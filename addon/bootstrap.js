const path="/zotero-notes-mcp/v1";
let busy=false,observer;
const base=w=>w.PathUtils.join(Services.dirsvc.get("Home",Ci.nsIFile).path,".local","share","zotero-notes-mcp");
async function record(ids){
 const w=Zotero.getMainWindow();if(!w)return;
 for(let id of ids){
 const t=Zotero.Items.get(id);
 if(!t?.isNote()||t.deleted||t.libraryID!==Zotero.Libraries.userLibraryID)continue;
 const p=w.PathUtils.join(w.PathUtils.profileDir,"web-note-"+t.libraryID+"-"+t.key+".json");
 if(!await w.IOUtils.exists(p))continue;
 const stamp=(await w.IOUtils.stat(p)).lastModified;
 if(Math.abs(Date.now()-stamp)>90000)continue;
 const file=w.PathUtils.join(base(w),"reading-"+t.key+"-"+stamp+".json");
 if(await w.IOUtils.exists(file))continue;
 const before=JSON.parse(await w.IOUtils.readUTF8(p)).html;
 if(before&&before!==t.getNote())await w.IOUtils.writeUTF8(file,JSON.stringify({before,after:t.getNote()}),{tmpPath:file+".tmp",flush:true});
 }
}
function install(){}
function uninstall(){}
function shutdown(){if(observer)Zotero.Notifier.unregisterObserver(observer);delete Zotero.Server.Endpoints[path]}
function startup(){
 observer=Zotero.Notifier.registerObserver({notify(event,type,ids){if(event==="modify")record(ids).catch(e=>Zotero.logError(e))}},["item"],"notes-mcp");
 const E=function(){};
 E.prototype={supportedMethods:["POST"],supportedDataTypes:["application/json"],permitBookmarklet:false,allowRequestsFromUnsafeWebContent:false,
 async init(req){
 const send=o=>[200,"application/json",JSON.stringify(o)];
 try{
 const w=Zotero.getMainWindow(),p=w.PathUtils.join(Services.dirsvc.get("Home",Ci.nsIFile).path,".local","share","zotero-notes-mcp","token");
 const a=req.data;
 if(!a.token||a.token!==(await w.IOUtils.readUTF8(p)).trim())return send({error:"unauthorized"});
 if(busy)return send({error:"busy, retry"});
 busy=true;
 try{return send({result:await run(a,w)})}finally{busy=false}
 }catch(e){return send({error:String(e.message||e)})}
 }};
 Zotero.Server.Endpoints[path]=E;
}
async function run(a,w){
 const lib=Zotero.Libraries.userLibraryID;
 const get=async key=>{const t=await Zotero.Items.getByLibraryAndKeyAsync(lib,key);if(!t||t.deleted)throw Error("item unavailable");return t};
 const info=t=>({key:t.key,title:t.getDisplayTitle(),parent:t.parentKey||null});
 const editors=t=>Zotero.Notes._editorInstances.filter(e=>e.itemID===t.id);
 const check=t=>{
 if(!t.isEditable()||t.deleted||t.getNote()!==a.before)throw Error("revision conflict");
 for(let e of editors(t)){
 const f=e._iframeWindow?.wrappedJSObject;
 if(!f?.getDataSync(false)||f.getDataSync(true))throw Error("editor busy or unsaved changes");
 }
 };
 if(a.op==="ping")return {version:Zotero.version};
 if(a.op==="active"){
 let tabs=w.Zotero_Tabs,tab=tabs._getTab(tabs.selectedID)?.tab;
 if(tab?.type!=="note")throw Error("no active note tab");
 let t=Zotero.Items.get(tab.data.itemID);if(t.libraryID!==lib)throw Error("personal library only");
 let e=editors(t).find(r=>r.tabID===tab.id)||editors(t)[0],v=e?._iframeWindow?.wrappedJSObject?._currentEditorInstance?._editorCore?.view;
 if(!v)throw Error("editor loading");
 let {from,to}=v.state.selection;
 return {...info(t),from,to,selection:v.state.doc.textBetween(from,to,"\n"),block:v.state.doc.resolve(from).index()+1,dirty:!!e._iframeWindow.wrappedJSObject.getDataSync(true)};
 }
 if(a.op==="list"||a.op==="papers"){
 const s=new Zotero.Search();s.libraryID=lib;
 s.addCondition("itemType",a.op==="list"?"is":"isNot","note");
 if(a.op==="papers")s.addCondition("title","contains",a.q);
 else if(a.q)s.addCondition("note","contains",a.q);
 const ids=await s.search(),items=await Zotero.Items.getAsync(ids);
 return items.filter(t=>!t.deleted&&(a.op==="list"?t.isNote():t.isRegularItem())).map(info);
 }
 if(a.op==="create"){
 const t=new Zotero.Item("note");t.libraryID=lib;
 if(a.parent){let r=await get(a.parent);if(!r.isRegularItem())throw Error("invalid parent");t.parentID=r.id}
 t.setNote(a.html);await t.saveTx();return info(t);
 }
 const t=await get(a.key);
 if(a.op==="annotations"){
 const docs=t.isAttachment()?[t]:await Zotero.Items.getAsync(t.getAttachments());
 return docs.filter(d=>d.isPDFAttachment()).flatMap(d=>d.getAnnotations().map(x=>({key:x.key,pdf:d.key,page:x.annotationPageLabel,text:x.annotationText,comment:x.annotationComment})));
 }
 if(a.op==="citation"){
 if(!t.isRegularItem())throw Error("need bibliographic item");
 let ci={uris:[Zotero.URI.getItemURI(t)],itemData:Zotero.Utilities.Item.itemToCSLJSON(t)};
 if(a.page){ci.locator=a.page;ci.label="page"}
 let c={citationItems:[ci],properties:{}};
 return {html:'<span class="citation" data-citation="'+encodeURIComponent(JSON.stringify(c))+'">'+Zotero.EditorInstanceUtilities.formatCitation(c)+'</span>'};
 }
 if(a.op==="annotation"){
 if(!t.isAnnotation()||!["highlight","underline","note"].includes(t.annotationType))throw Error("need text annotation");
 let j=await Zotero.Annotations.toJSON(t);j.id=t.key;j.attachmentItemID=t.parentID;
 return {html:Zotero.EditorInstanceUtilities.serializeAnnotations([j]).html};
 }
 if(!t.isNote())throw Error("not a note");
 if(a.op==="read")return {...info(t),html:t.getNote(),open:editors(t).length};
 if(a.op==="image"){
 check(t);
 const raw=w.atob(a.data),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
 let x=await Zotero.Attachments.importEmbeddedImage({blob:new w.Blob([bytes],{type:a.mime}),parentItemID:t.id});
 return x.key;
 }
 if(a.op==="copyimage"){
 const src=await get(a.source),img=await get(a.image);
 if(!src.isNote()||img.parentID!==src.id||!img.isEmbeddedImageAttachment())throw Error("invalid embedded image");
 let result;
 await Zotero.DB.executeTransaction(async()=>{check(t);result=await Zotero.Attachments.copyEmbeddedImage({attachment:img,note:t})});
 return result.key;
 }
 if(a.op==="imagecheck"){
 const x=await get(a.image);return x.parentID===t.id&&x.isAttachment()&&await x.fileExists();
 }
 if(a.op==="write"){
 if(!a.html||!a.html.startsWith("<div"))throw Error("invalid note");
 await Zotero.DB.executeTransaction(async()=>{check(t);t.setNote(a.html);await t.save()});
  const stored=await Zotero.DB.valueQueryAsync("SELECT note FROM itemNotes WHERE itemID=?",[t.id]);
  if(!String(stored).includes(t.getNote()))throw Error("database verification failed; check backup");
  return {html:t.getNote()};
 }
 throw Error("unsupported operation");
}
