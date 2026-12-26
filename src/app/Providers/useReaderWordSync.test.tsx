/** @jest-environment jsdom */
/** @jest-environment-options {"url":"http://localhost:3000"} */
import {act,renderHook,waitFor} from '@testing-library/react';
import {useReducer} from 'react';
import {useReaderWordSync} from './useReaderWordSync';
import {wordsReducer} from '../reducers/words-reducer';
import type {WordActions} from '../reducers/words-reducer';
import type {WordTypes} from '../types/word-types';
import type {ContentStateTypes} from '../reducers/content-reducer';
import {clearReaderCache,readReaderCache,writeReaderCache} from './reader-cache';
// Long enough for the stand-in database to finish several transactions.
const settled=()=>new Promise(resolve=>setTimeout(resolve,40));
const run=(change:()=>void)=>act(async()=>{change();await settled();});
const failWrites=()=>jest.spyOn(IDBObjectStore.prototype,'put').mockImplementation(()=>{throw new Error('Storage full');});

// The reader's own channel never hears itself, so another one plays the other tab.
const listeners=new Set<(event:MessageEvent)=>void>();
const otherTab=(key:string)=>listeners.forEach(l=>l(new MessageEvent('message',{data:key})));
(global as any).BroadcastChannel=class{
 postMessage(){}
 addEventListener(_:string,l:any){listeners.add(l);}
 removeEventListener(_:string,l:any){listeners.delete(l);}
};
const old={id:'old',surfaceForm:'既存',contexts:['older-line'],reviewData:{reps:20,due:'2030-01-01'}} as unknown as WordTypes;
const saved={id:'new-word',baseForm:'日本',surfaceForm:'日本',definition:'Japan',phonetic:'にほん',transliteration:'nihon',contexts:['line'],reviewData:{reps:1,due:'2030-01-01'}};
const content=[{id:'netflix:83028069',title:'episode-01',content:[{id:'line',time:64,targetLang:'日本語です',baseLang:'Japanese'}],snippets:[]}] as unknown as ContentStateTypes[];
function deliver(word:unknown=saved,language='japanese',origin=location.origin){
 window.dispatchEvent(new MessageEvent('message',{source:window,origin,data:{type:'ll-reader-import',entry:{kind:'word',key:'saved-word',origin,language,word}}}));
}
function mount(ready=true,language='japanese'){
 return renderHook(({ready,language})=>{
  const [words,dispatch]=useReducer((state:WordTypes[],action:WordActions)=>wordsReducer(state,action) as WordTypes[],[old]);
  useReaderWordSync({language,ready,words,content,dispatch});return words;
 },{initialProps:{ready,language}});
}
beforeEach(async()=>{for(const l of ['japanese','chinese'])await clearReaderCache(l);jest.spyOn(window,'postMessage').mockImplementation(()=>{});global.fetch=jest.fn();});
afterEach(()=>jest.restoreAllMocks());
test('word-only delivery updates React and the browser copy without a content payload or any API call',async()=>{
 await writeReaderCache('japanese-contentState',content);
 const hook=mount();await run(()=>deliver());
 await waitFor(()=>expect(hook.result.current).toHaveLength(2));
 const item=hook.result.current[1];expect(item).toMatchObject({...saved,originalContext:'episode-01',time:64,isDue:false});
 expect((await readReaderCache<any>('japanese-wordsState'))!).toHaveLength(2);
 expect(await readReaderCache('japanese-contentState')).toEqual(content);expect(fetch).not.toHaveBeenCalled();
 expect(window.postMessage).toHaveBeenCalledWith({type:'ll-reader-import-applied',key:'saved-word'},location.origin);
});
test('replayed words never duplicate entries or reset existing review progress',async()=>{
 const hook=mount();await run(()=>deliver());await run(()=>deliver());
 await waitFor(()=>expect(hook.result.current).toHaveLength(2));
 await run(()=>deliver({...saved,id:'old',reviewData:{reps:1,due:'2030-01-01'}}));
 expect(hook.result.current[0].reviewData.reps).toBe(20);expect(hook.result.current).toHaveLength(2);
});
test('waits until reader initialization before merging the active word list',async()=>{
 const hook=mount(false);await run(()=>deliver());
 expect(await readReaderCache('japanese-wordsState')).toBeNull();
 expect(window.postMessage).not.toHaveBeenCalledWith({type:'ll-reader-import-applied',key:'saved-word'},location.origin);
 hook.rerender({ready:true,language:'japanese'});
 await waitFor(()=>expect(hook.result.current).toHaveLength(2));
});
test('a storage failure neither changes React state nor acknowledges delivery; focus retries locally',async()=>{
 const hook=mount();const write=failWrites();
 await run(()=>deliver());expect(hook.result.current).toHaveLength(1);
 expect(window.postMessage).not.toHaveBeenCalledWith({type:'ll-reader-import-applied',key:'saved-word'},location.origin);
 write.mockRestore();await run(()=>window.dispatchEvent(new Event('focus')));
 await waitFor(()=>expect(hook.result.current).toHaveLength(2));expect(fetch).not.toHaveBeenCalled();
});
test('another language with no cache stays queued until initialized, without altering the visible list',async()=>{
 const hook=mount(true,'chinese');await run(()=>deliver());
 expect(hook.result.current).toHaveLength(1);expect(await readReaderCache('japanese-wordsState')).toBeNull();
 hook.rerender({ready:true,language:'japanese'});await waitFor(()=>expect(hook.result.current).toHaveLength(2));
 expect(fetch).not.toHaveBeenCalled();
});
test('updates an existing inactive-language word cache without changing the active React list',async()=>{
 await writeReaderCache('japanese-wordsState',[old]);const hook=mount(true,'chinese');
 await run(()=>deliver());expect(hook.result.current).toHaveLength(1);
 expect((await readReaderCache<any>('japanese-wordsState'))!).toHaveLength(2);
});
test('other tabs add new word IDs once and cannot overwrite existing review cards',async()=>{
 const hook=mount();
 await writeReaderCache('japanese-wordsState',[{...old,reviewData:{reps:1}},saved,saved]);
 await run(()=>otherTab('japanese-wordsState'));
 expect(hook.result.current).toHaveLength(2);expect(hook.result.current[0].reviewData.reps).toBe(20);
});
test('a word delivered while the list changes keeps both',async()=>{
 const other={...saved,id:'other-word',surfaceForm:'別'};
 const h=renderHook(()=>{
  const [words,dispatch]=useReducer((state:WordTypes[],action:WordActions)=>wordsReducer(state,action) as WordTypes[],[old]);
  useReaderWordSync({language:'japanese',ready:true,words,content,dispatch});return {words,dispatch};
 });
 act(()=>{deliver();});
 act(()=>h.result.current.dispatch({type:'addWord',word:other as unknown as WordTypes}));
 await act(settled);
 const ids=['new-word','old','other-word'];
 expect(h.result.current.words.map(w=>w.id).sort()).toEqual(ids);
 expect((await readReaderCache<any>('japanese-wordsState'))!.map(w=>w.id).sort()).toEqual(ids);
});
test('ignores untrusted origins and malformed returned words',async()=>{
 const hook=mount();await run(()=>deliver(saved,'japanese','https://example.com'));await run(()=>deliver({id:'broken'}));
 expect(hook.result.current).toHaveLength(1);expect(await readReaderCache('japanese-wordsState')).toBeNull();
});
