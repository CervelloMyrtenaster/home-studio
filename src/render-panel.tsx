import { useEffect, useRef, useState } from "react";
import { Html } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import * as T from "three";
import type { WebGLPathTracer } from "three-gpu-pathtracer";

// Accumulate subpixel camera offsets when the GPU cannot compile the tracing shader.
async function supersample(
  renderer: T.WebGLRenderer, scene: T.Scene, camera: T.Camera,
  target: HTMLCanvasElement, limit: number, signal: AbortSignal,
  progress: (n: number) => void,
) {
  const view = camera.clone() as T.PerspectiveCamera | T.OrthographicCamera;
  const {width,height}=target;
  const output=target.getContext("2d")!;
  const side=Math.ceil(Math.sqrt(limit));
  const oldSize=renderer.getSize(new T.Vector2());
  const ratio=renderer.getPixelRatio();
  try {
    renderer.setPixelRatio(1);
    renderer.setSize(width,height,false);
    for(let i=0;i<limit;i++){
      await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
      if(signal.aborted)return;
      view.setViewOffset(width,height,((i%side)+.5)/side-.5,(Math.floor(i/side)+.5)/side-.5,width,height);
      renderer.render(scene,view);
      output.globalAlpha=1/(i+1);
      output.drawImage(renderer.domElement,0,0);
      progress(i+1);
    }
  }finally{
    output.globalAlpha=1;
    renderer.setPixelRatio(ratio);
    renderer.setSize(oldSize.x,oldSize.y,false);
  }
}

export function RenderPanel() {
  const { scene, camera, gl } = useThree();
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [limit, setLimit] = useState(16);
  const [status, setStatus] = useState("");
  const [running, setRunning] = useState(false);
  const [ready, setReady] = useState(false);
  const job = useRef<AbortController | null>(null);
  useEffect(() => () => job.current?.abort(), []);
  async function start() {
    if (job.current || !canvas.current) return;
    const task = new AbortController();
    job.current = task;
    setRunning(true);
    setReady(false);
    setStatus("準備場景…");
    let tracer: WebGLPathTracer | undefined,
      renderer: T.WebGLRenderer | undefined;
    const target = canvas.current;
    const frame = () =>
      new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    try {
      const { WebGLPathTracer } = await import("three-gpu-pathtracer");
      if (task.signal.aborted) return;
      const scale = Math.min(1, 1280 / gl.domElement.width);
      target.width=Math.round(gl.domElement.width*scale);
      target.height=Math.round(gl.domElement.height*scale);
      const output=target.getContext("2d")!;
      const raster=async()=>{
        await supersample(gl,scene,camera,target,limit,task.signal,n=>{
          setStatus("漸進式反鋸齒 · "+n+" / "+limit+" spp");
          setReady(true);
        });
        setStatus("已完成漸進式反鋸齒 "+limit+" spp");
      };
      const debug=gl.getContext().getExtension("WEBGL_debug_renderer_info");
      const device=debug?gl.getContext().getParameter(debug.UNMASKED_RENDERER_WEBGL):"";
      if(/SwiftShader|llvmpipe/i.test(device)||!gl.extensions.has("EXT_color_buffer_float")) {
        await raster();
        return;
      }
      const snapshot = new T.Scene();
      snapshot.background=scene.background;
      scene.updateMatrixWorld(true);
      scene.traverseVisible(obj=>{
        if(obj instanceof T.Mesh && (Array.isArray(obj.material)||obj.material instanceof T.MeshStandardMaterial)){
          const mesh=new T.Mesh(obj.geometry,obj.material);
          obj.matrixWorld.decompose(mesh.position,mesh.quaternion,mesh.scale);
          snapshot.add(mesh);
        } else if(obj instanceof T.PointLight||obj instanceof T.SpotLight||obj instanceof T.DirectionalLight){
          const lamp=obj.clone(false);
          obj.matrixWorld.decompose(lamp.position,lamp.quaternion,lamp.scale);
          if((obj instanceof T.SpotLight||obj instanceof T.DirectionalLight)&&(lamp instanceof T.SpotLight||lamp instanceof T.DirectionalLight)){
            obj.target.getWorldPosition(lamp.target.position);
            snapshot.add(lamp.target);
          }
          snapshot.add(lamp);
        }
      });
      renderer = new T.WebGLRenderer({
        preserveDrawingBuffer: true,
      });
      if (!renderer.extensions.has("EXT_color_buffer_float"))
        throw Error("GPU");
      renderer.setSize(
        Math.round(gl.domElement.width * scale),
        Math.round(gl.domElement.height * scale),
        false,
      );
      renderer.toneMapping = T.ACESFilmicToneMapping;
      tracer = new WebGLPathTracer(renderer);
      tracer.tiles.set(3, 3);
      tracer.textureSize.set(512, 512);
      tracer.bounces = 4;
      tracer.renderDelay = 0;
      tracer.fadeDuration = 0;
      tracer.minSamples = 1;
      tracer.rasterizeScene = false;
      tracer.setScene(snapshot, camera.clone());
      let lastProgress=performance.now();
      while (tracer.samples < limit) {
        await frame();
        if (task.signal.aborted) return;
        const previous=tracer.samples;
        tracer.renderSample();
        if(tracer.samples>previous)lastProgress=performance.now();
        if(performance.now()-lastProgress>15000){
          await raster();
          return;
        }
        if(tracer.samples>=1)output.drawImage(renderer.domElement,0,0);
        setStatus(
          "路徑追蹤 · " + Math.floor(tracer.samples) + " / " + limit + " spp",
        );
        if (tracer.samples >= 1) setReady(true);
      }
      setStatus("已完成 " + limit + " spp");
    } catch (error) {
      console.error(error);
      setStatus("此裝置無法執行路徑追蹤，可用「輸出文件」儲存即時視角。");
    } finally {
      tracer?.dispose();
      renderer?.dispose();
      job.current = null;
      setRunning(false);
      if (task.signal.aborted) setStatus("已取消渲染");
    }
  }
  return (
    <Html
      calculatePosition={(_, __, size) => [size.width / 2, size.height / 2]}
      fullscreen
      zIndexRange={[4, 4]}
      style={{ pointerEvents: "none" }}
    >
      <button
        className="render-open"
        onClick={() => dialog.current?.showModal()}
      >
        高品質渲染
      </button>
      <dialog
        className="render-box"
        ref={dialog}
        onClose={() => job.current?.abort()}
      >
        <div className="section-line">
        <h2>漸進式渲染</h2>
          <button onClick={() => dialog.current?.close()}>關閉</button>
        </div>
        <canvas ref={canvas} aria-label="渲染結果" />
        <div className="row wrap">
          <select
            aria-label="採樣數"
            value={limit}
            disabled={running}
            onChange={(e) => setLimit(Number(e.target.value))}
          >
            {[4, 16, 64, 128].map((n) => (
              <option key={n} value={n}>
                {n} spp
              </option>
            ))}
          </select>
          {running ? (
            <button onClick={() => {job.current?.abort();setStatus("已取消渲染")}}>取消渲染</button>
          ) : (
            <button onClick={start}>開始渲染</button>
          )}
          <button
            disabled={!ready}
            onClick={() => {
              const a = document.createElement("a");
              a.href = canvas.current!.toDataURL();
              a.download = "住宅渲染.png";
              a.click();
            }}
          >
            儲存 PNG
          </button>
        </div>
        <p role="status">{status}</p>
      </dialog>
    </Html>
  );
}
