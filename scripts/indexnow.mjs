// IndexNow 제출 — Bing(·네이버·Yandex 등)에 "이 주소가 바뀌었으니 다시 긁어 가라"고 알린다.
//   node scripts/indexnow.mjs              사이트맵의 모든 주소
//   node scripts/indexnow.mjs / /blog      지정한 경로만
//
// 2026-12-03 Bing에서 '슈퍼코더'를 검색하면 홈 결과 아래에 예전 Framer 사이트 시절 사진
// (framerusercontent.com 인터뷰 인물 사진)이 붙어 나와 홈 재크롤링을 요청하려고 만들었다.
// Bing은 사이트맵 ping을 2022년에 막아서 IndexNow가 유일한 즉시 알림 경로다.
//
// 키 파일은 public/<KEY>.txt (내용 = 키). 운영(www.supercoder.co)에 배포된 뒤에만 제출이 통한다.
// 키를 바꾸면 파일 이름·내용과 아래 KEY를 함께 바꾼다.
const HOST = "www.supercoder.co";
const KEY = "ee9ad3e95e1122d3ed587269b86f4cfa";

const paths = process.argv.slice(2);
let urls;
if (paths.length) {
  urls = paths.map((p) => new URL(p, `https://${HOST}`).href);
} else {
  const xml = await (await fetch(`https://${HOST}/sitemap.xml`)).text();
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
}

const keyRes = await fetch(`https://${HOST}/${KEY}.txt`);
if (!keyRes.ok || (await keyRes.text()).trim() !== KEY) {
  console.error(`키 파일이 운영에 없다: https://${HOST}/${KEY}.txt — main 배포 후 다시 실행`);
  process.exit(1);
}

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls }),
});
// 200 = 접수, 202 = 접수(키 검증 대기). 그 외는 실패.
console.log(`${res.status} ${res.statusText} — ${urls.length}개 제출`);
if (res.status !== 200 && res.status !== 202) {
  console.error(await res.text());
  process.exit(1);
}
