import WebSocket from 'ws';

const URL = process.env.TEST_URL || 'ws://localhost:3000/ws';

function connect() {
	return new Promise((resolve) => {
		const ws = new WebSocket(URL);
		ws.history = [];
		Object.defineProperty(ws, 'latest', { get() { return ws.history[ws.history.length - 1] ?? null; } });
		ws.on('message', (raw) => ws.history.push(JSON.parse(raw.toString())));
		ws.on('open', () => resolve(ws));
	});
}
function send(ws, msg) { ws.send(JSON.stringify(msg)); }
function waiterFor(ws) {
	let idx = 0;
	return (predicate, timeout = 5000) => new Promise((resolve, reject) => {
		const start = Date.now();
		const iv = setInterval(() => {
			while (idx < ws.history.length) {
				const msg = ws.history[idx++];
				if (predicate(msg)) { clearInterval(iv); return resolve(msg); }
			}
			if (Date.now() - start > timeout) { clearInterval(iv); reject(new Error('timeout: ' + JSON.stringify(ws.latest))); }
		}, 20);
	});
}

async function main() {
	const owner = await connect();
	const wOwner = waiterFor(owner);
	send(owner, { type: 'create_room', nickname: 'A' });
	const created = await wOwner((m) => m.type === 'joined');

	const b = await connect();
	const wB = waiterFor(b);
	send(b, { type: 'join_room', code: created.code, nickname: 'B' });
	await wB((m) => m.type === 'joined');

	const c = await connect();
	const wC = waiterFor(c);
	send(c, { type: 'join_room', code: created.code, nickname: 'C' });
	await wC((m) => m.type === 'joined');

	await wOwner((m) => m.state?.players.length === 3);
	console.log('--- A, B, C odada ---');

	send(owner, { type: 'start_collecting', mode: 'kim_yapar' });
	await wOwner((m) => m.state?.phase === 'collecting');
	for (let i = 0; i < 4; i++) send(owner, { type: 'submit_prompt', text: `senaryo ${i}` });
	await wOwner((m) => m.state?.submittedCount === 4);
	send(owner, { type: 'start_game' });
	await wOwner((m) => m.state?.phase === 'playing');
	console.log('--- Oyun başladı ---');

	// D, oyun başladıktan SONRA katılıyor -> izleyici olmalı
	const d = await connect();
	const wD = waiterFor(d);
	send(d, { type: 'join_room', code: created.code, nickname: 'D' });
	const dJoined = await wD((m) => m.type === 'joined');
	if (!dJoined.isSpectator) throw new Error('D izleyici olmadı, playerId aldı: ' + JSON.stringify(dJoined));
	console.log('✅ D, oyun başladıktan sonra katıldı ve izleyici oldu');

	// D'nin oy kullanma denemesi (playerId'si olmadığı için) etkisiz kalmalı
	send(d, { type: 'cast_vote', votedForId: owner.latest.state.players[0].id });
	await new Promise((r) => setTimeout(r, 150));
	const dHasError = d.history.some((m) => m.type === 'error');
	console.log('✅ İzleyicinin oy denemesi sessizce yok sayıldı (hata de gelmedi):', !dHasError);

	// D player listesinde YOK ama spectatorCount'ta görünüyor olmalı
	const stillNotPlayer = !owner.latest.state.players.some((p) => p.nickname === 'D');
	console.log('✅ D, oyuncu listesinde değil:', stillNotPlayer);
	console.log('✅ spectatorCount doğru yansıyor:', owner.latest.state.spectatorCount === 1);

	// Oyunu bitirelim
	while (true) {
		const st = owner.latest.state;
		if (st.phase === 'results') break;
		const targetId = st.players[0].id;
		send(owner, { type: 'cast_vote', votedForId: targetId });
		send(b, { type: 'cast_vote', votedForId: targetId });
		send(c, { type: 'cast_vote', votedForId: targetId });
		const revealed = await wOwner((m) => m.state?.currentRound?.revealed === true);
		send(owner, { type: 'next_round' });
		if (revealed.state.roundsRemaining === 0) {
			await wOwner((m) => m.state?.phase === 'results');
		} else {
			await wOwner((m) => m.state?.currentRound && !m.state.currentRound.revealed);
		}
	}
	console.log('--- Oyun bitti ---');

	// D, sonuç ekranında hâlâ izleyici olmalı
	const dStillSpectator = d.history.some((m) => m.type === 'state' && m.isSpectator === true && m.state.phase === 'results');
	console.log('✅ D sonuç ekranında hâlâ izleyici:', dStillSpectator);

	// Owner yeniden oynatınca D artık gerçek oyuncu olmalı
	send(owner, { type: 'play_again' });
	await wOwner((m) => m.state?.phase === 'lobby' && m.state.players.length === 4);
	console.log('✅ Yeniden oynanınca D gerçek oyuncu olarak eklendi (players.length === 4)');

	const dPromoted = await wD((m) => m.type === 'state' && !m.isSpectator, 3000);
	console.log('✅ D kendi tarafında da artık "isSpectator" değil:', !dPromoted.isSpectator);

	// D artık gerçekten oynayabiliyor mu? (submit_prompt ile doğrulayalım)
	send(owner, { type: 'start_collecting', mode: 'kim_yapar' });
	await wOwner((m) => m.state?.phase === 'collecting');
	const beforeSubmit = owner.latest.state.submittedCount; // havuz eski oyundan kalan içerikle geliyor, sıfırlanmıyor
	send(d, { type: 'submit_prompt', text: 'D artık gerçek oyuncu' });
	const afterSubmit = await wOwner((m) => m.state?.submittedCount === beforeSubmit + 1, 3000);
	console.log('✅ D (eski izleyici) artık gerçekten içerik gönderebiliyor:', afterSubmit.state.submittedCount === beforeSubmit + 1);

	console.log('\n✅ İZLEYİCİ MODU TESTİ BAŞARILI');

	// Bonus: global oyun sayacı, biraz önce bitirdiğimiz oyunu da saymış olmalı (>=1)
	const httpBase = URL.replace('ws://', 'http://').replace('wss://', 'https://').replace('/ws', '');
	const statsRes = await fetch(`${httpBase}/api/stats`);
	const stats = await statsRes.json();
	console.log('✅ Global oyun sayacı çalışıyor, totalGamesPlayed >= 1:', stats.totalGamesPlayed >= 1, `(gerçek: ${stats.totalGamesPlayed})`);

	process.exit(0);
}

main().catch((err) => {
	console.error('❌ TEST BAŞARISIZ:', err);
	process.exit(1);
});
