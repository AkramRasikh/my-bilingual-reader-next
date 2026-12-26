/** @jest-environment jsdom */
/** @jest-environment-options {"url":"http://localhost:3000"} */
import {act,renderHook,waitFor} from '@testing-library/react';
import {useReducer} from 'react';
import {useReaderReviewSync} from './useReaderReviewSync';
import {contentReducer,type ContentStateTypes} from '../reducers/content-reducer';
import {wordsReducer,type WordActions} from '../reducers/words-reducer';
import type {WordTypes} from '../types/word-types';
import {clearReaderCache,readReaderCache,writeReaderCache} from './reader-cache';
// Long enough for the stand-in database to finish several transactions.
const settled=()=>new Promise(resolve=>setTimeout(resolve,40));
const run=(change:()=>void)=>act(async()=>{change();await settled();});
const failWrites=()=>jest.spyOn(IDBObjectStore.prototype,'put').mockImplementation(()=>{throw new Error('Storage full');});

const review={due:'2020-01-01',reps:2};
const next={due:'2030-01-01',reps:3};
const snippet={id:'s',time:10,targetLang:'日本語',baseLang:'Japanese',reviewData:review};
const line={id:'line',time:9,targetLang:'日本語',baseLang:'Japanese',reviewData:review};
const word={id:'w',surfaceForm:'日本',contexts:['line'],reviewData:review};
const initial=[{id:'netflix:83028069',title:'episode',content:[line],snippets:[snippet],contentIndex:0},{id:'youtube-id',title:'Other',content:[],snippets:[],contentIndex:1}] as unknown as ContentStateTypes[];
function mount(ready=true,language='japanese'){
 return renderHook(({ready,language})=>{
  const [content,dispatchContent]=useReducer(contentReducer,initial);
  const [words,dispatchWords]=useReducer((state:WordTypes[],action:WordActions)=>wordsReducer(state,action) as WordTypes[],[word] as unknown as WordTypes[]);
  useReaderReviewSync({language,ready,words,content,dispatchWords,dispatchContent});return {content,words};
 },{initialProps:{ready,language}});
}
function deliver(cardKind='snippet',before:unknown=snippet,after:unknown={...snippet,reviewData:next},language='japanese',breakdown=false){
 const value=(before ?? after) as {id:string};window.dispatchEvent(new MessageEvent('message',{source:window,origin:location.origin,data:{type:'ll-reader-import',entry:{kind:'review',key:'review-'+cardKind,origin:location.origin,language,contentId:'netflix:83028069',cardKind,id:value.id,before,after,breakdown}}}));
}
beforeEach(async()=>{for(const l of ['japanese','chinese'])await clearReaderCache(l);jest.spyOn(window,'postMessage').mockImplementation(()=>{});global.fetch=jest.fn();});
afterEach(()=>jest.restoreAllMocks());
test('confirmed snippet review patches React and localStorage without changing other content',async()=>{
 const h=mount();await run(()=>deliver());await waitFor(()=>expect(h.result.current.content[0].snippets![0].reviewData).toEqual(next));
 expect(h.result.current.content[0].content[0].reviewData).toEqual(review);expect(h.result.current.content[1]).toEqual(initial[1]);
 expect((await readReaderCache<any>('japanese-contentState'))![0].snippets[0].reviewData).toEqual(next);expect(fetch).not.toHaveBeenCalled();
});
test('replays and stale incoming reviews cannot reset newer progress',async()=>{
 const h=mount();await run(()=>deliver());await run(()=>deliver());await run(()=>deliver('snippet',snippet,{...snippet,reviewData:{reps:1,due:'2021-01-01'}}));
 expect(h.result.current.content[0].snippets![0].reviewData).toEqual(next);
});
test('snippet deletion and sentence review removal preserve the transcript and other records',async()=>{
 const h=mount();await run(()=>deliver('snippet',snippet,null));expect(h.result.current.content[0].snippets).toEqual([]);
 const {reviewData:_review,...without}=line;await run(()=>deliver('sentence',line,without));
 expect(h.result.current.content[0].content[0].reviewData).toBeUndefined();expect(h.result.current.content[0].content[0].targetLang).toBe(line.targetLang);
});
test('word grades update the existing word; retirement deletes only that word',async()=>{
 const h=mount();await run(()=>deliver('word',word,{...word,reviewData:next}));expect(h.result.current.words[0].reviewData).toEqual(next);
 await run(()=>deliver('word',{...word,reviewData:next},null));expect(h.result.current.words).toEqual([]);expect(h.result.current.content).toEqual(initial);
});
test('browser storage failure keeps React unchanged until persistence can retry',async()=>{
 const h=mount();const write=failWrites();
 await run(()=>deliver());expect(h.result.current.content).toEqual(initial);expect(window.postMessage).not.toHaveBeenCalledWith(expect.objectContaining({type:'ll-reader-import-applied'}),location.origin);
 write.mockRestore();await run(()=>window.dispatchEvent(new Event('focus')));expect(h.result.current.content[0].snippets![0].reviewData).toEqual(next);
});
test('waits for initialization and never creates a partial inactive language cache',async()=>{
 const h=mount(false,'chinese');await run(()=>deliver());expect(await readReaderCache('japanese-contentState')).toBeNull();
 h.rerender({ready:true,language:'japanese'});
 await waitFor(()=>expect(h.result.current.content[0].snippets![0].reviewData).toEqual(next));
});

test('adds a confirmed new snippet once and preserves its later review progress',async()=>{
 const h=mount();
 const captured={...snippet,id:'local-snippet',time:13};
 await run(()=>deliver('snippet',null,captured));
 await run(()=>deliver('snippet',captured,{...captured,reviewData:next}));
 await run(()=>deliver('snippet',null,captured));
 expect(h.result.current.content[0].snippets).toEqual([snippet,{...captured,reviewData:next}]);
 expect(h.result.current.content[0].content).toEqual([line]);
});

test('confirmed Netflix breakdown merges annotations while preserving newer review progress',async()=>{
 const h=mount();
 await run(()=>deliver('sentence',line,{...line,reviewData:next}));
 await run(()=>deliver('sentence',line,{...line,sentenceStructure:'noun',meaning:'Japanese'},'japanese',true));
 expect(h.result.current.content[0].content[0]).toEqual({...line,reviewData:next,sentenceStructure:'noun',meaning:'Japanese'});
});
