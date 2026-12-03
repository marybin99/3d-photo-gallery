import assert from 'node:assert/strict'
import test from 'node:test'
import { createClient } from '@supabase/supabase-js'
import { defaultRoomNames, mapNameLines, namesFromRecords, roomName, validateRoomName } from '../src/features/rooms/roomModel.ts'
import { fillArtworkSlots, slotLabel } from '../src/features/artworks/artworkModel.ts'
import { artworks } from '../src/features/artworks/artworkSlots.ts'
import { createRoomRepository } from '../src/features/rooms/roomRepository.ts'

test('room names trim spaces, reject empty or oversized names and retain stable room codes',()=>{
  assert.equal(validateRoomName('  계절의 기억  '),'계절의 기억')
  assert.throws(()=>validateRoomName('   '))
  assert.throws(()=>validateRoomName('가'.repeat(25)))
  assert.throws(()=>validateRoomName('봄\n여름'))
  const names=namesFromRecords([{id:'B',name:'계절의 기억',is_open:true,updated_at:'today'}])
  assert.equal(roomName('B',names),'계절의 기억')
  assert.equal(roomName('A',names),defaultRoomNames.A)
  assert.equal(roomName('LOBBY',names),'로비')
  assert.match(slotLabel('05',names),/^계절의 기억 · 정면 벽/)
  const long='가나다라마바사아자차카타파하가나다라마바사아자차카'
  assert.equal(mapNameLines(long).join(''),long)
  assert.ok(mapNameLines(long).every(line=>Array.from(line).length<=8))
})

test('unregistered and hidden slots have empty frames without demo photos or descriptions',()=>{
  const empty=fillArtworkSlots([])
  assert.equal(empty.length,36)
  assert.ok(empty.every(art=>art.image===''&&art.title===''&&art.description===''))
  empty.forEach((art,index)=>assert.deepEqual(art.position,artworks[index].position))
  const published={...artworks[4],title:'공개 작품',image:'https://example.test/photo.webp'}
  const mixed=fillArtworkSlots([published])
  assert.equal(mixed.length,36)
  assert.equal(mixed.filter(art=>art.image).length,1)
  assert.equal(mixed.find(art=>art.id===published.id)?.title,'공개 작품')
})

test('room rename uses the existing identifier and version without writing artwork positions',async()=>{
  const calls:{url:URL;method:string;body:string}[]=[]
  const client=createClient('https://room-test.supabase.co','test-key',{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{fetch:async(input,init)=>{
      calls.push({url:new URL(String(input)),method:init?.method??'GET',body:String(init?.body??'')})
      return new Response(JSON.stringify({id:'B',name:'봄의 기록',is_open:true,updated_at:'new'}),{headers:{'content-type':'application/json'}})
    }},
  })
  const record={id:'B' as const,name:'B 전시실',is_open:true,updated_at:'2026-11-13T00:00:00Z'}
  const next=await createRoomRepository(client).rename(record,' 봄의 기록 ')
  assert.equal(next.name,'봄의 기록')
  assert.match(calls[0].url.pathname,/gallery_rooms$/)
  assert.equal(calls[0].method,'PATCH')
  assert.deepEqual(JSON.parse(calls[0].body),{name:'봄의 기록'})
  assert.equal(calls[0].url.searchParams.get('id'),'eq.B')
  assert.equal(calls[0].url.searchParams.get('updated_at'),`eq.${record.updated_at}`)
  await createRoomRepository(client).rename(record, record.name, '#123ABC')
  assert.deepEqual(JSON.parse(calls[1].body),{name:record.name,entrance_color:'#123abc'})
  assert.equal(calls[1].url.searchParams.get('updated_at'),`eq.${record.updated_at}`)
  assert.ok(calls[1].url.searchParams.get('select')?.split(',').includes('entrance_color'))
  await createRoomRepository(client).rename(record, record.name, undefined, '#FE1234')
  assert.deepEqual(JSON.parse(calls[2].body),{name:record.name,sign_text_color:'#fe1234'})
  assert.equal(calls[2].url.searchParams.get('updated_at'),`eq.${record.updated_at}`)
  assert.ok(calls[2].url.searchParams.get('select')?.split(',').includes('sign_text_color'))
})

test('room rename reports a conflict instead of overwriting a newer name',async()=>{
  const client=createClient('https://room-test.supabase.co','test-key',{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{fetch:async()=>new Response(JSON.stringify({code:'PGRST116',message:'No matching row'}),{status:406,headers:{'content-type':'application/json'}})},
  })
  await assert.rejects(()=>createRoomRepository(client).rename({id:'A',name:'A 전시실',is_open:true,updated_at:'old'},'새 이름'),/다른 곳에서/)
})

test('room reads share requests, expire after five minutes, and invalidate after a write', async (t) => {
  let clock = 0
  t.mock.method(Date, 'now', () => clock)
  const rooms = ['A', 'B', 'C'].map((id) => ({ id, name: id, is_open: true, updated_at: 'original' }))
  let reads = 0
  const client = createClient('https://room-cache.supabase.co', 'test-key', {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      fetch: async (_input, init) => {
        if (init?.method === 'PATCH') {
          rooms[0] = { ...rooms[0], is_open: false, updated_at: 'changed' }
          return Response.json(rooms[0])
        }
        reads++
        return Response.json(rooms)
      },
    },
  })
  const gallery = createRoomRepository(client)
  const admin = createRoomRepository(client)
  const first = gallery.list()
  assert.equal(admin.list(), first)
  await first
  clock += 5 * 60 * 1000 - 1
  await gallery.list()
  assert.equal(reads, 1)
  clock++
  const latest = await gallery.list()
  assert.equal(reads, 2)
  await admin.setOpen(latest[0], false)
  assert.equal((await gallery.list())[0].is_open, false)
  assert.equal(reads, 3)
  await gallery.list(true)
  assert.equal(reads, 4)
})
