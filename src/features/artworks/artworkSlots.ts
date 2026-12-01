import { additionalRoomAreas } from '../gallery/layout.ts'
import type { Artwork } from './types.ts'
const frontSlots: Artwork[] = [
  {id:'01', title:'', description:'', image:'', position:[-23.75,2.1,-3.8],rotation:Math.PI/2,zone:'A',wall:'front'},
  {id:'02', title:'', description:'', image:'', position:[-23.75,2.1,0],rotation:Math.PI/2,zone:'A',wall:'front'},
  {id:'03', title:'', description:'', image:'', position:[-23.75,2.1,4],rotation:Math.PI/2,zone:'A',wall:'front'},
  {id:'04', title:'', description:'', image:'', position:[-23.75,2.1,7.8],rotation:Math.PI/2,zone:'A',wall:'front'},
  {id:'05', title:'', description:'', image:'', position:[-5.7,2.1,-21.75],rotation:0,zone:'B',wall:'front'},
  {id:'06', title:'', description:'', image:'', position:[-1.9,2.1,-21.75],rotation:0,zone:'B',wall:'front'},
  {id:'07', title:'', description:'', image:'', position:[1.9,2.1,-21.75],rotation:0,zone:'B',wall:'front'},
  {id:'08', title:'', description:'', image:'', position:[5.7,2.1,-21.75],rotation:0,zone:'B',wall:'front'},
  {id:'09', title:'', description:'', image:'', position:[23.75,2.1,-3.8],rotation:-Math.PI/2,zone:'C',wall:'front'},
  {id:'10', title:'', description:'', image:'', position:[23.75,2.1,0],rotation:-Math.PI/2,zone:'C',wall:'front'},
  {id:'11', title:'', description:'', image:'', position:[23.75,2.1,4],rotation:-Math.PI/2,zone:'C',wall:'front'},
  {id:'12', title:'', description:'', image:'', position:[23.75,2.1,7.8],rotation:-Math.PI/2,zone:'C',wall:'front'},
]

// Left/right are relative to entering each gallery from the lobby.
const spacing = [-5.7, -1.9, 1.9, 5.7]
const sideSlots: Artwork[] = (['A', 'B', 'C'] as const).flatMap((zone, roomIndex) =>
  (['left', 'right'] as const).flatMap((wall, sideIndex) =>
    spacing.map((offset, index): Artwork => {
      let position: Artwork['position']
      let rotation: number
      if (zone === 'B') {
        position = [wall === 'left' ? -7.75 : 7.75, 2.1, -14 + offset]
        rotation = wall === 'left' ? Math.PI / 2 : -Math.PI / 2
      } else {
        const north = zone === 'A' ? wall === 'right' : wall === 'left'
        position = [(zone === 'A' ? -16 : 16) + offset, 2.1, north ? -5.75 : 9.75]
        rotation = north ? 0 : Math.PI
      }
      const id = String(13 + roomIndex * 8 + sideIndex * 4 + index).padStart(2, '0')
      return {
        id,
        title: '',
        description: '',
        image: '',
        position, rotation, zone, wall,
      }
    })
  )
)
export const artworks: Artwork[] = [...frontSlots, ...sideSlots]

// Reuse the three-wall arrangement of A/C, with stable twelve-slot IDs per room.
export function artworkSlots(ids: string[]): Artwork[] {
  return [...artworks, ...additionalRoomAreas(ids).flatMap(area => {
    const templateZone=area.x<0?'A':'C'
    const templateX=area.x<0?-16:16
    return artworks.filter(art => art.zone === templateZone).map((art, index): Artwork => ({
      ...art, id: `${area.id}-${String(index + 1).padStart(2, '0')}`, zone:area.id,
      position: [art.position[0] + area.x-templateX, art.position[1], art.position[2] + area.z-2],
    }))
  })]
}
