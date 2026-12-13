import pg from 'pg';
import { existsSync } from 'node:fs';
if(existsSync('.env.local'))process.loadEnvFile('.env.local');
const address=new URL(process.env.DATABASE_AUTHOR_URL);
if(!['127.0.0.1','localhost','[::1]'].includes(address.hostname))throw Error('Local DB only.');
const db=new pg.Client({connectionString:address.href});await db.connect();
try{
  const {rows:[r]}=await db.query('SELECT current_database() AS database, current_user AS role');
  console.log(JSON.stringify({database:r.database,role:r.role,port:address.port,appOrigin:process.env.APP_ORIGIN,
    mediaDirectory:process.env.READING_MEDIA_DIR,postgresBin:process.env.READING_POSTGRES_BIN,buildAvailable:existsSync('.next/BUILD_ID')},null,2));
}finally{await db.end();}
