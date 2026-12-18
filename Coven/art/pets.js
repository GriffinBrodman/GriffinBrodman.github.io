// Pet sprites from the hand-drawn maps in shared/pets.js.
import { PETS } from '../shared/pets.js';
import { sprite } from '../engine/gfx.js';

export function petSprite(petId, anim, frame = 0) {
  const pet = PETS[petId];
  if (!pet) return null;
  const rows = anim === 'walk' ? pet.walk[frame % pet.walk.length] : pet.sit;
  const w = Math.max(...rows.map(r => r.length)), h = rows.length;
  return sprite(`pet|${petId}|${anim}|${frame}`, w, h, p => { p.map(0, 0, rows, pet.palette); p.outline(); });
}
