import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import type { SourceDetail } from "../api/sources";
import styles from "./Post.module.css";

export function PostMedia({ note, images, pending, reload }: {
  note: SourceDetail["entry"] | undefined;
  images: readonly string[];
  pending: boolean;
  reload: () => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const viewer = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(false);
  const [failedUrl, setFailedUrl] = useState<string>();
  const videoFailed = !!note?.videoUrl && note.videoUrl === failedUrl;
  const [ratio, setRatio] = useState(1.5);

  function select(next: number) {
    if (next < 0 || next >= images.length) return;
    const node = strip.current;
    if (viewer.current?.open) {
      setZoom(false);
      setIndex(next);
      node?.scrollTo({ left: node.clientWidth * next, behavior: "instant" });
    } else if (node) node.scrollTo({ left: node.clientWidth * next });
  }

  if (note?.videoUrl && !videoFailed) return <video className={styles.video}
    controls playsInline preload="metadata" poster={images[0]} src={note.videoUrl}
    onLoadedMetadata={event => {
      if (!event.currentTarget.videoWidth) setFailedUrl(note.videoUrl);
    }}
    onError={() => setFailedUrl(note.videoUrl)} />;

  const controls = <>
    {index > 0 && <button aria-label="上一张" onClick={() => select(index - 1)}><ChevronLeft /></button>}
    {index < images.length - 1 && <button className={styles.next} aria-label="下一张" onClick={() => select(index + 1)}><ChevronRight /></button>}
    {images.length > 1 && <small aria-live="polite">{index + 1} / {images.length}</small>}
  </>;
  return <div onKeyDown={event => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      select(index + (event.key === "ArrowRight" ? 1 : -1));
    }
  }}>
    {images.length > 0 && <div className={styles.gallery} style={{ aspectRatio: ratio }}>
      <div className={styles.strip} ref={strip} aria-label="笔记图片" role="region"
        onScroll={event => {
          const node = event.currentTarget;
          if (node.clientWidth) setIndex(Math.round(node.scrollLeft / node.clientWidth));
        }}>
        {images.map((src, i) => <button key={src} tabIndex={i === index ? 0 : -1}
          aria-label={"查看大图 " + (i + 1)} onClick={() => {
            setIndex(i);
            setZoom(false);
            setOpen(true);
            viewer.current?.showModal();
          }}>
          <img src={src} alt={"笔记图片 " + (i + 1)} loading={i ? "lazy" : "eager"} referrerPolicy="no-referrer"
            onLoad={({ currentTarget: img }) => {
              if (!i && img.naturalHeight) setRatio(img.naturalWidth / img.naturalHeight);
            }}
            onError={event => { event.currentTarget.hidden = true; event.currentTarget.parentElement?.setAttribute("disabled", ""); }} />
          <span>图片暂时无法显示</span>
        </button>)}
      </div>
      {controls}
      {images.length > 1 && images.length <= 12 && <div className={styles.dots} aria-hidden="true">
        {images.map((src, i) => <i key={src} data-active={index === i} />)}
      </div>}
      <dialog ref={viewer} onClose={() => setOpen(false)} aria-label="查看大图" className={styles.viewer}
        onKeyDown={event => { if (event.key === "Escape") event.stopPropagation(); }}>
        {open && <>
        <div key={index} data-zoom={zoom} className={styles.canvas}>
          <img src={images[index]} alt={"大图 " + (index + 1)} referrerPolicy="no-referrer" onClick={() => setZoom(!zoom)} />
        </div>
        {controls}
        <button className={styles.close} aria-label="关闭大图" onClick={() => viewer.current?.close()}><X /></button>
        <button className={styles.zoom} aria-label={zoom ? "缩小" : "放大"} onClick={() => setZoom(!zoom)}>
          {zoom ? <ZoomOut /> : <ZoomIn />}
        </button>
        </>}
      </dialog>
    </div>}
    {note?.type === "video" && <div className={styles.hint} role="status">
      {pending ? "正在加载视频…" : <>
        <span>{videoFailed ? "视频加载失败，请打开原文播放视频" : "暂未获取到视频地址"}</span>
        <button className={styles.retryVideo} onClick={reload}>重新加载视频</button>
      </>}
    </div>}
  </div>;
}
