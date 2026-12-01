"use client";

import { useEffect, useRef } from "react";
import { isMobileMotion } from "@/lib/motion";

/**
 * 홈 히어로·마지막 CTA 바탕 — 로고의 '<>' 모양 가로 띠(2026-11-30 시안 4-B, 예전 유리 물결 FlutedGlassBg 대신).
 * 서비스소개서 표지처럼 가로 띠마다 남색 → 키컬러 블루 → 연한 블루로 넘어가는 경계를 엇갈려,
 * 가운데는 남색 마름모, 왼쪽은 '<', 오른쪽은 '>'로 바깥을 가리킨다. 글은 남색 마름모 위라 잘 읽힌다.
 * - 색: 남색 #2144A5 · 키컬러 #3A6FFF · 끝은 순백 대신 연한 블루에서 멈춤(LIGHT 0.55 — "양 끝 흰색 줄여줘").
 * - 모션(11/30 모션 시안 D '가운데에서 퍼짐'): 가운데 띠에서 시작한 물결이 위아래로 동시에 퍼져 '<>'가 바깥으로 열리는 느낌.
 *   그 전엔 4-B 띠 물결(위에서 아래로 차례로). 가운데에서 빛이 나오는 모션은 "혼란스럽다"로 뺐다. 모션 시안: _docs/홈페이지 개편/홈히어로_모션_시안.html
 * - scrim(px): 위에서 그 높이까지 남색을 살짝 덮어 GNB 흰 로고·메뉴가 밝은 띠에 묻히지 않게(홈 히어로만).
 * 시안: _docs/홈페이지 개편/홈히어로_꺾쇠배경_시안.html (1 '>' · 2 '><' · 3 '<>' · 4 흰색 줄임 + 모션 4-A~4-D).
 *
 * WebGL 프래그먼트 셰이더 하나. 30fps 제한, 화면 밖이거나 탭이 숨겨지면 멈춘다. prefers-reduced-motion이면 정지 화면 한 장.
 * WebGL이 없으면 그리지 않는다(부모의 CSS 그라데이션이 대체 바탕). 위치·크기는 app/landing.css(#hero-glass·#final-glass).
 */

const VERT = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

const FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 r;uniform float t;uniform float n;uniform float scrim;
const vec3 NAVY=vec3(.129,.267,.647), BLUE=vec3(.227,.435,1.), LIGHT=vec3(.953,.965,1.);
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 uv=gl_FragCoord.xy/r; float y=1.-uv.y;               // y: 위 0 → 아래 1
  float b=floor(y*n), yc=(b+.5)/n, k=1.-abs(2.*yc-1.);       // k: 가운데 띠 1, 위아래 끝 0
  float db=abs(b-(n-1.)*.5);                                 // 가운데 띠에서 몇 번째
  float f=abs(uv.x-.5)+.30*(1.-k);                           // 띠마다 '<>' 모양 거리(가운데 띠가 가장 작다)
  float e=.56+.065*sin(t*1.2-db*1.1);                        // 가운데에서 퍼짐 — 가운데 띠부터 위아래로 동시에 밀렸다 돌아옴
  float d=f-e;
  vec3 c=mix(NAVY,BLUE,smoothstep(-.30,-.02,d));
  c=mix(c,LIGHT,.55*smoothstep(-.02,.30,d));                 // 끝은 연한 블루에서 멈춤
  float py=(1.-uv.y)*r.y;                                    // 위에서부터 px(기기 픽셀)
  if(scrim>0.) c=mix(c,NAVY,.55*(1.-smoothstep(scrim*.3,scrim,py)));
  c*=1.-.035*(1.-smoothstep(0.,.012,fract(y*n)));           // 띠 사이 아주 옅은 선
  c+=(hash(gl_FragCoord.xy)-.5)*.012;                        // 밴딩 방지
  gl_FragColor=vec4(c,1.);
}`;

export default function ChevronBandsBg({ canvasId, scrim = 0 }: { canvasId: string; scrim?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const gl = c.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
    if (!gl) return;

    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const prog = gl.createProgram()!;
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const uR = gl.getUniformLocation(prog, "r");
    const uT = gl.getUniformLocation(prog, "t");
    const uN = gl.getUniformLocation(prog, "n");
    const uScrim = gl.getUniformLocation(prog, "scrim");

    // 모바일은 해상도 배율을 1로 — 띠 경계가 부드러운 그림이라 흐려지지 않고, 휴대폰 GPU 부담이 1/4로 준다
    // (2026-12-01 "모바일에서 모션 때문에 느리다", lib/motion.ts)
    const dpr = Math.min(window.devicePixelRatio || 1, isMobileMotion() ? 1 : 2);
    const size = () => {
      c.width = Math.round(c.offsetWidth * dpr);
      c.height = Math.round(c.offsetHeight * dpr);
      gl.viewport(0, 0, c.width, c.height);
      gl.uniform2f(uR, c.width, c.height);
      gl.uniform1f(uN, Math.min(11, Math.max(6, Math.round(c.offsetHeight / 72)))); // 띠 하나 약 72px
      gl.uniform1f(uScrim, scrim * dpr);
    };
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    const draw = (ms: number) => {
      gl.uniform1f(uT, 4 + (reduce ? 0 : (ms - t0) / 1000));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };

    size();
    if (reduce) {
      draw(t0);
      const onResize = () => { size(); draw(t0); };
      window.addEventListener("resize", onResize);
      return () => window.removeEventListener("resize", onResize);
    }

    let raf = 0, last = 0, visible = true;
    const loop = (ms: number) => {
      raf = requestAnimationFrame(loop);
      if (ms - last < 33) return; // 30fps
      last = ms;
      draw(ms);
    };
    const start = () => { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(loop); };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); else stop(); });
    io.observe(c);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);
    const onResize = () => { size(); draw(performance.now()); };
    window.addEventListener("resize", onResize);
    draw(t0);
    start();

    return () => {
      stop();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("resize", onResize);
    };
  }, [scrim]);

  return <canvas ref={ref} id={canvasId} aria-hidden="true" />;
}
