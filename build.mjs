import { mkdir, copyFile } from 'node:fs/promises';

const output = new URL('./dist/', import.meta.url);
await mkdir(output, { recursive: true });
for (const file of ['index.html', 'style.css', 'app.js', 'color.js', 'demos.js']) {
  await copyFile(new URL(file, import.meta.url), new URL(file, output));
}
console.log('배포 파일 생성 완료: dist');
