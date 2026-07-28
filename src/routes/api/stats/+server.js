import { json } from '@sveltejs/kit';
import { globalStats, rooms } from '$lib/server/rooms.js';

// GET /api/stats — anasayfada gösterilen eğlenceli, kişisel olmayan sayaç.
// totalGamesPlayed yalnızca bellekte tutulur (sunucu yeniden başlarsa sıfırlanır).
export function GET() {
	return json({
		totalGamesPlayed: globalStats.totalGamesPlayed,
		activeRooms: rooms.size
	});
}
