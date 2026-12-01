import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import BackgroundEffect from '../components/BackgroundEffect';

gsap.registerPlugin(ScrollTrigger);

// Solo el fondo 3D del hero (copiado de la v1). Sin más secciones por ahora.
export default function App() {
  const sectionRef = useRef(null);
  const bgRef = useRef(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.to(bgRef.current, {
        opacity: 0.2,
        scale: 1.08,
        ease: 'none',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="relative h-screen w-full overflow-hidden bg-black"
    >
      {/* EFECTO DE FONDO 3D — no tocar */}
      <div ref={bgRef} className="absolute inset-0">
        <BackgroundEffect imageSrc="/textures/wall.jpg" depthSrc="/textures/wall-depth.webp" />
      </div>

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/10 via-black/25 to-black" />
    </section>
  );
}
