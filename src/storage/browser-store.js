import { createEmptyStore } from "../domain/schema.js";
import { migrateLegacyData } from "../domain/migrate-legacy.js";
import { migrateV4ToV5 } from "../domain/migrate-v4-to-v5.js";
import { validateStore } from "../domain/validate-store.js";
export const CURRENT_STORAGE_KEY="liftlog-v5", PREVIOUS_STORAGE_KEY="liftlog-v4", LEGACY_STORAGE_KEY="liftlog-v3";
function parse(raw,label){try{return{value:JSON.parse(raw),error:null};}catch{return{value:null,error:label+" contains invalid JSON."};}}
export function createBrowserStore(storage=globalThis.localStorage){
 if(!storage)throw new Error("Browser storage is unavailable.");
 function save(data){const v=validateStore(data);if(!v.valid)return{ok:false,error:"Data validation failed.",details:v.errors};try{storage.setItem(CURRENT_STORAGE_KEY,JSON.stringify(data));return{ok:true};}catch(e){return{ok:false,error:e instanceof Error?e.message:"Storage write failed."};}}
 function load(){
  let raw;try{raw=storage.getItem(CURRENT_STORAGE_KEY);}catch(e){return{ok:false,data:null,error:e.message||"Storage read failed."};}
  if(raw!==null){const p=parse(raw,"Current LIFTLOG data");if(p.error)return{ok:false,data:null,error:p.error};const v=validateStore(p.value);return v.valid?{ok:true,data:p.value,migrated:false,report:null}:{ok:false,data:null,error:"Current LIFTLOG data failed validation.",details:v.errors};}
  let v4;try{v4=storage.getItem(PREVIOUS_STORAGE_KEY);}catch(e){return{ok:false,data:null,error:e.message||"Previous data read failed."};}
  if(v4!==null){const p=parse(v4,"Previous LIFTLOG data");if(p.error)return{ok:false,data:null,error:p.error};const m=migrateV4ToV5(p.value);if(!m.ok)return{ok:false,data:null,error:m.error};const v=validateStore(m.data);if(!v.valid)return{ok:false,data:null,error:"v4 migration failed validation.",details:v.errors};const s=save(m.data);return s.ok?{ok:true,data:m.data,migrated:true,report:m.report}:{ok:false,data:null,error:"Migration succeeded in memory but could not be saved.",details:[s.error]};}
  let old;try{old=storage.getItem(LEGACY_STORAGE_KEY);}catch(e){return{ok:false,data:null,error:e.message||"Legacy data read failed."};}
  if(old===null)return{ok:true,data:createEmptyStore(),migrated:false,report:null};
  const m=migrateLegacyData(old),v=validateStore(m.data);if(!v.valid)return{ok:false,data:null,error:"Legacy data could not be migrated safely.",details:v.errors};
  const s=save(m.data);return s.ok?{ok:true,data:m.data,migrated:m.report.migrated,report:m.report}:{ok:false,data:null,error:"Migration succeeded in memory but could not be saved.",details:[s.error]};
 }
 function restore(rawBackup){
  const p=parse(rawBackup,"Backup");
  if(p.error)return{ok:false,error:p.error};
  let candidate=p.value, report=null;
  if(candidate?.schemaVersion===4){
   const migrated=migrateV4ToV5(candidate);
   if(!migrated.ok)return{ok:false,error:migrated.error,details:migrated.report?.warnings};
   candidate=migrated.data; report=migrated.report;
  } else if(candidate?.schemaVersion===3 || !candidate?.schemaVersion){
   const migrated=migrateLegacyData(candidate);
   if(!migrated.report.migrated && !migrated.report.alreadyCurrent && migrated.report.warnings.length)
    return{ok:false,error:"Legacy backup could not be recognised safely.",details:migrated.report.warnings};
   const legacyRecords=(Array.isArray(candidate?.log)?candidate.log.length:0)+(Array.isArray(candidate?.bodyweight)?candidate.bodyweight.length:0);
   if(legacyRecords>0 && migrated.report.workoutsKept===0 && migrated.report.bodyweightEntriesKept===0)
    return{ok:false,error:"No recoverable records were found in this legacy backup.",details:migrated.report.warnings};
   candidate=migrated.data; report=migrated.report;
  }
  const validation=validateStore(candidate);
  if(!validation.valid)return{ok:false,error:"Backup failed validation.",details:validation.errors};
  const saved=save(candidate);
  return saved.ok?{ok:true,data:candidate,report}:{ok:false,error:saved.error,details:saved.details};
 }
 function exportBackup(){const loaded=load();return loaded.ok?{ok:true,json:JSON.stringify(loaded.data,null,2)}:loaded;}
 return{load,save,restore,exportBackup};
}
