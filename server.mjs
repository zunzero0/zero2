import http from 'node:http';
import {readFile} from 'node:fs/promises';
const routes=new Map(['index.html','style.css','app.js','color.js','demos.js'].map(file=>['/'+file,file]));
routes.set('/','index.html');
const types={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8'};
const port=Number(process.env.PORT||5173);
const server=http.createServer(async(req,res)=>{
  const file=routes.get(new URL(req.url,'http://localhost').pathname);
  if(!file){res.writeHead(404);res.end('Not found');return;}
  try{const data=await readFile(new URL(file,import.meta.url));res.writeHead(200,{'Content-Type':types[file.split('.').pop()],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(data);}
  catch{res.writeHead(500);res.end('Unable to read file');}
});
server.on('error',error=>{console.error(error.code==='EADDRINUSE'?`포트 ${port}을 사용 중이에요. 이미 실행 중인 색길 창을 닫거나 다른 PORT를 지정해 주세요.`:error.message);process.exitCode=1;});
server.listen(port,'0.0.0.0',()=>console.log(`색길 실행: http://localhost:${port} (종료: Ctrl+C)`));
