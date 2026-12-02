/* ============================================================
   SISE · Lógica del sitio
   Requiere data.js cargado antes que este archivo.
   ============================================================ */
(function () {
  'use strict';

  const $  = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Iconos ----------
     Los reales vienen de icons.js (exportados de Figma, ya con
     currentColor). FALLBACK guarda los que aún no tengo del diseño:
     para sustituirlos basta con añadir esa clave a ICONOS. */
  const I = (typeof ICONOS !== 'undefined') ? ICONOS : {};

  const FALLBACK = {
    'chevron-simple': '<svg viewBox="0 0 12 16"><path fill="currentColor" d="M2.6 0h4.1L11.8 8l-5.1 8H2.6l5.1-8z"/></svg>',
    /* Provisional: falta el icono de duración del diseño */
    'reloj': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.4 2"/></svg>',
    /* Provisional: birrete neutro para las carreras cuyo icono
       todavia no ha llegado del diseno. */
    'carrera': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.6 22 8.4l-10 4.8L2 8.4z"/><path d="M6 10.6v4.6c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.6"/></svg>',
    /* Los iconos de area (area-*) viven en icons.js. */
    'caret': '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    /* Logo de YouTube Shorts: el cuerpo toma el color del contenedor
       y el triángulo va calado en blanco. */
    'shorts': '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M17.77 10.32c1.36.56 2.18 1.79 2.19 3.15.01 1.37-.76 2.63-2 3.23l-8.5 4.57c-.52.29-1.1.44-1.7.44-1.38 0-2.67-.77-3.32-2-.97-1.83-.27-4.1 1.56-5.07l1.27-.68-1.2-.5A3.63 3.63 0 0 1 4 10.24c0-1.37.76-2.64 2-3.23l8.49-4.57c1.83-.97 4.1-.27 5.07 1.56s.28 4.1-1.56 5.06l-1.43.76 1.2.5Z"/><path fill="#fff" d="M9.9 9.2 15.4 12l-5.5 2.8z"/></svg>'
  };

  const ico = (k) => I[k] || FALLBACK[k] || '';

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  /* ---------- Carga diferida de fondos ----------
     Las imágenes van como background-image en elementos que existen desde
     el primer momento, así que el navegador se bajaba las 28 de golpe.
     Con data-bg solo se piden cuando su bloque se acerca a la pantalla.

     Se usa un barrido por scroll en vez de IntersectionObserver: si el
     navegador pausa los frames, los callbacks del observer no llegan y
     los huecos se quedarían vacíos. Un barrido no depende de eso. */
  let porCargar = [];
  let lazyTick = false;

  function cargaFondo(el) {
    el.style.backgroundImage = `url('${el.dataset.bg}')`;
    el.removeAttribute('data-bg');
  }

  /* Fondos declarados en el HTML con data-bg (tarjetas del hub, panel
     de pilares, cierre): entran en la misma cola que los de data.js. */
  function recogeFondosDelHtml() {
    document.querySelectorAll('[data-bg]').forEach((el) => {
      if (porCargar.indexOf(el) === -1) porCargar.push(el);
    });
  }

  /* Cuanto se adelanta la carga. Al entrar solo una pantalla por
     delante -lo demas competiria con la foto del banner, que es la que
     mide el rendimiento-; cuando la pagina ya esta lista, dos y media,
     para que nada llegue tarde al hacer scroll. */
  let margenLazy = 1;
  window.addEventListener('load', () => {
    setTimeout(() => { margenLazy = 1.6; barrerFondos(); }, 700);
  });

  function barrerFondos() {
    const limite = window.innerHeight * margenLazy;
    porCargar = porCargar.filter((el) => {
      const r = el.getBoundingClientRect();
      if (r.top > limite || r.bottom < -limite) return true;
      cargaFondo(el);
      return false;
    });
  }

  function onScrollLazy() {
    if (lazyTick) return;
    lazyTick = true;
    setTimeout(() => { lazyTick = false; barrerFondos(); }, 90);
  }
  recogeFondosDelHtml();
  window.addEventListener('scroll', onScrollLazy, { passive: true });
  window.addEventListener('resize', onScrollLazy, { passive: true });

  /* ---------- Imagen según el tamaño de pantalla ----------
     Cualquier entrada de data.js admite 'imgMovil' además de 'img'.
     Si existe, se usa en pantallas estrechas: así no hay que recortar
     una foto apaisada a cuadrada y perder los laterales. */
  const MQ_MOVIL = window.matchMedia('(max-width: 820px)');
  /* El banner tiene su propio corte porque se apila antes que el resto:
     a 1024px el formulario baja debajo de la foto. De momento coincide
     con el general -la foto vertical solo encaja en un telefono-, pero
     queda separado para poder moverlo sin tocar lo demas. */
  const MQ_BANNER = MQ_MOVIL;
  const imgDe = (d, campo, mq) => {
    const base = campo || 'img';
    const movil = d[base + 'Movil'] || d[base + 'movil'];
    return ((mq || MQ_MOVIL).matches && movil) ? movil : d[base];
  };

  // Elementos que hay que repintar si se cruza el punto de corte
  const conFondoDinamico = [];

  function fondo(el, url, yaMismo) {
    if (yaMismo) { el.style.backgroundImage = `url('${url}')`; return; }
    el.dataset.bg = url;
    porCargar.push(el);
    barrerFondos();
  }

  function fondoDato(el, d, campo, yaMismo, mq) {
    conFondoDinamico.push({ el, d, campo, mq });
    fondo(el, imgDe(d, campo, mq), yaMismo);
  }

  /* Al cruzar el punto de corte se cambian las imágenes ya pintadas.
     Se comprueba tanto con el evento de matchMedia como en cada resize:
     algunos navegadores y vistas embebidas no emiten el primero. */
  let eraMovil = MQ_MOVIL.matches;
  let eraBanner = MQ_BANNER.matches;

  function revisaCorte() {
    if (MQ_MOVIL.matches === eraMovil && MQ_BANNER.matches === eraBanner) return;
    eraMovil = MQ_MOVIL.matches;
    eraBanner = MQ_BANNER.matches;
    conFondoDinamico.forEach(({ el, d, campo, mq }) => {
      const url = imgDe(d, campo, mq);
      if (el.dataset.bg) el.dataset.bg = url;
      else el.style.backgroundImage = `url('${url}')`;
    });
    if (typeof window.__repintarRejillas === 'function') window.__repintarRejillas();
  }

  MQ_MOVIL.addEventListener('change', revisaCorte);
  MQ_BANNER.addEventListener('change', revisaCorte);
  window.addEventListener('resize', revisaCorte, { passive: true });
  window.addEventListener('orientationchange', revisaCorte);
  // Para el HTML generado con plantillas
  function attrFondo(url, yaMismo) {
    return yaMismo ? `style="background-image:url('${esc(url)}')"` : `data-bg="${esc(url)}"`;
  }
  function observarNuevos(ctx) {
    $$('[data-bg]', ctx).forEach((el) => {
      if (!porCargar.includes(el)) porCargar.push(el);
    });
    barrerFondos();
  }
  // Red de seguridad: lo que siga pendiente tras cargar la página entra igual
  window.addEventListener('load', () => setTimeout(barrerFondos, 400));

  /* ============================================================
     1. HEADER — fondo sólido al hacer scroll
     ============================================================ */
  let menuLateralAbierto = null;

  const header = $('#siteHeader');

  /* --- Paginas internas (carreras.html, cursos.html, idiomas.html) ---
     Los enlaces a secciones del home tienen que apuntar al index, y el
     fondo de pagina es el claro.

     El panel solido de la cabecera solo se fuerza donde la pagina abre
     con una seccion clara: ahi el texto blanco seria invisible. Si abre
     con banner -.hero o .car-hero- la cabecera va transparente sobre la
     foto, como en el inicio, y el panel aparece al bajar. */
  const esInterna = !$('#inicio');
  const conBanner = !!$('.hero, .car-hero');
  if (esInterna) {
    document.body.classList.add('pagina-interna');
    if (!conBanner) header.classList.add('is-stuck');
    // Reescribe los anclas cuyo destino no existe en esta pagina
    $$('a[href^="#"]').forEach((a) => {
      const id = a.getAttribute('href').slice(1);
      if (id && !document.getElementById(id)) a.setAttribute('href', 'index.html#' + id);
    });
  }


  /* Al bajar el menu se aparta y al subir vuelve, para devolverle
     pantalla al contenido sin perder el acceso a la navegacion.
     Reglas: nunca se esconde en la cabecera de la pagina, ni con un
     desplegable o el menu lateral abiertos, ni si el gesto es un
     temblor de trackpad de un par de pixeles. */
  const CABECERA_SEGURA = 260;   // por encima de esto siempre visible
  const GESTO_MINIMO    = 6;     // px que hay que mover para contar

  let ultimoY = window.scrollY;

  const hayAlgoAbierto = () => !!(
    $('.nav-item.is-open') ||
    (menuLateralAbierto && menuLateralAbierto())
  );

  function mostrarMenu() { header.classList.remove('is-hidden'); }

  /* Si el salto lo ha provocado un enlace del propio menu, esconderlo
     seria castigar al que acaba de usarlo: se mantiene a la vista
     mientras dura el desplazamiento. */
  let treguaHasta = 0;
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (a && a.getAttribute('href').length > 1) treguaHasta = Date.now() + 1100;
  }, true);

  function onScrollHeader() {
    const y = Math.max(0, window.scrollY);
    if (!esInterna || conBanner) header.classList.toggle('is-stuck', y > 40);

    const salto = y - ultimoY;
    if (Math.abs(salto) < GESTO_MINIMO) return;
    ultimoY = y;

    /* En el catalogo la cabecera no se aparta al bajar: ahi se usa a
       cada rato para cambiar de categoria. */
    if (document.body.classList.contains('pagina-catalogo') ||
        y < CABECERA_SEGURA || hayAlgoAbierto() || Date.now() < treguaHasta) {
      mostrarMenu();
      return;
    }
    header.classList.toggle('is-hidden', salto > 0);
  }

  onScrollHeader();
  window.addEventListener('scroll', onScrollHeader, { passive: true });

  /* Si se llega al menu con el tabulador tiene que estar a la vista */
  header.addEventListener('focusin', mostrarMenu);

  /* Rellena cualquier elemento con data-ico usando icons.js */
  $$('[data-ico]').forEach((el) => {
    const svg = ico(el.dataset.ico);
    if (svg) el.innerHTML = svg;
  });

  /* ============================================================
     1a. BANNER PRINCIPAL — carrusel
     ============================================================ */
  const heroStage = $('#heroStage');
  const heroDots  = $('#heroDots');
  const heroSec   = $('.hero');

  if (heroStage && typeof HERO_SLIDES !== 'undefined' && HERO_SLIDES.length) {
    const hs = HERO_SLIDES;
    const elL1  = $('.hero-title .l1');
    const elL2  = $('.hero-title .l2');
    const elSub = $('.hero-sub');
    const elCopy = $('.hero-copy');

    if (elCopy) {
      const d0 = hs[0];
      elCopy.classList.toggle('sin-texto', !(d0.l1 || d0.l2 || d0.sub));
    }

    /* Solo la primera diapositiva se pide de inmediato: es la que mide
       el rendimiento. Las demas esperan a que la pagina este lista, y
       hasta entonces ni siquiera estan en la cola de carga. */
    const pendientes = [];
    const capas = hs.map((d, i) => {
      const c = document.createElement('div');
      c.className = 'hero-slide' + (i === 0 ? ' is-on' : '');
      if (i === 0) fondoDato(c, d, 'img', true, MQ_BANNER);
      else pendientes.push(() => fondoDato(c, d, 'img', false, MQ_BANNER));
      /* Encuadre propio de la diapositiva. La misma foto apaisada tiene
         que aguantar el banner ancho del escritorio y la caja casi
         cuadrada del movil, y el sujeto no siempre esta al centro: en
         la segunda el rotulo va pegado a la izquierda y con el encuadre
         normal se quedaba cortado a la mitad. */
      if (d.pos || d.posMovil) {
        const encuadra = () => {
          c.style.backgroundPosition =
            (MQ_BANNER.matches && d.posMovil) ? d.posMovil : (d.pos || '');
        };
        encuadra();
        MQ_BANNER.addEventListener('change', encuadra);
      }
      heroStage.appendChild(c);
      return c;
    });

    const cargaResto = () => pendientes.forEach((f) => f());
    if (document.readyState === 'complete') setTimeout(cargaResto, 600);
    else window.addEventListener('load', () => setTimeout(cargaResto, 600));

    // Con una sola diapositiva no hay carrusel que valga
    if (hs.length > 1) {
      $('#heroNav').hidden = false;
      heroDots.innerHTML = hs.map((d, i) =>
        `<button class="hero-dot${i === 0 ? ' is-on' : ''}" type="button" role="tab"
                 aria-selected="${i === 0}" aria-label="Diapositiva ${i + 1} de ${hs.length}"></button>`
      ).join('');
      const puntos = $$('.hero-dot', heroDots);

      let actual = 0;

      function verHero(i) {
        i = (i + hs.length) % hs.length;
        if (i === actual) return;
        capas[actual].classList.remove('is-on');
        puntos[actual].classList.remove('is-on');
        puntos[actual].setAttribute('aria-selected', 'false');
        capas[i].classList.add('is-on');
        puntos[i].classList.add('is-on');
        puntos[i].setAttribute('aria-selected', 'true');
        actual = i;

        const d = hs[i];
        const pinta = () => {
          if (elL1)  elL1.textContent  = d.l1  || '';
          if (elL2)  elL2.textContent  = d.l2  || '';
          if (elSub) elSub.textContent = d.sub || '';
          // Sin texto no debe quedar el hueco del título
          elCopy.classList.toggle('sin-texto', !(d.l1 || d.l2 || d.sub));
        };
        if (reduceMotion || !elCopy) pinta();
        else {
          elCopy.classList.add('is-swap');
          setTimeout(() => { pinta(); elCopy.classList.remove('is-swap'); }, 200);
        }
      }

      puntos.forEach((b, i) => b.addEventListener('click', () => verHero(i)));
      heroDots.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const sig = (actual + (e.key === 'ArrowRight' ? 1 : -1) + hs.length) % hs.length;
        verHero(sig);
        puntos[sig].focus();
      });

      /* ---- Arrastre con ratón y dedo ----
         El formulario y los controles quedan fuera: dentro de ellos se
         escribe y se pulsa, no se arrastra. */
      const UMBRAL = 60;
      let x0 = 0, dx = 0, arrastrando = false, pid = null;

      function puedeArrastrar(t) {
        return !t.closest('.lead-card') && !t.closest('.hero-nav') &&
               !t.closest('a') && !t.closest('button');
      }

      heroSec.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || !puedeArrastrar(e.target)) return;
        arrastrando = true; x0 = e.clientX; dx = 0; pid = e.pointerId;
        heroSec.classList.add('is-dragging');
        heroStage.style.transition = 'none';
        // Con captura, el gesto sigue llegando aunque el dedo salga del
        // banner a media pasada.
        try { heroSec.setPointerCapture(pid); } catch (_) {}
      });

      heroSec.addEventListener('pointermove', (e) => {
        if (!arrastrando || e.pointerId !== pid) return;
        dx = e.clientX - x0;
        // Acompaña el gesto sin desplazarse tanto como el dedo
        const seguir = Math.max(-70, Math.min(70, dx * 0.28));
        heroStage.style.transform = `translateX(${seguir}px)`;
      });

      function sueltaHero(e) {
        if (!arrastrando || (e && e.pointerId !== pid)) return;
        arrastrando = false;
        heroSec.classList.remove('is-dragging');
        heroStage.style.transition = 'transform .35s var(--ease)';
        heroStage.style.transform = '';
        if (Math.abs(dx) > UMBRAL) verHero(actual + (dx < 0 ? 1 : -1));
        dx = 0;
      }
      heroSec.addEventListener('pointerup', sueltaHero);
      heroSec.addEventListener('pointercancel', sueltaHero);
      /* Ya no hace falta escuchar pointerleave: con la captura el puntero
         no "sale" del banner, y en tactil ese evento cortaba el gesto en
         cuanto el dedo pasaba por encima de otro elemento. */

      // Un arrastre no debe acabar abriendo un enlace
      heroSec.addEventListener('click', (e) => {
        if (Math.abs(dx) > 8) { e.preventDefault(); e.stopPropagation(); }
      }, true);
    }
  }

  /* ============================================================
     1d. VIDEO DEL BANNER
     ============================================================
     El banner es un carrusel de tres: la primera lleva el lema de la
     marca y las otras dos son piezas de campana con su texto dentro de
     la imagen. El video sustituye a la foto de la primera y se aparta
     en las demas, que si no se quedarian mudas.

     El archivo no se pide hasta que hace falta: en movil no se carga, y
     en escritorio se engancha cuando el banner ya esta en pantalla. */
  const heroVideo = $('#heroVideo');
  const escenaVideo = $('#heroStage');

  if (heroVideo && escenaVideo) {
    const enEscritorio = window.matchMedia('(min-width:821px)');
    let cargado = false;

    function carga() {
      if (cargado || !enEscritorio.matches || reduceMotion) return;
      cargado = true;
      heroVideo.src = heroVideo.dataset.src;
    }

    function sincroniza() {
      const primera = $('.hero-slide', escenaVideo);
      const manda = !!primera && primera.classList.contains('is-on');
      heroVideo.classList.toggle('is-on', manda);
      if (manda) {
        carga();
        /* Puede fallar por politica de reproduccion automatica: con el
           video mudo no deberia, pero si pasa se queda el poster y la
           pagina sigue igual. */
        const r = heroVideo.play();
        if (r && r.catch) r.catch(() => {});
      } else if (cargado) {
        heroVideo.pause();
      }
    }

    /* Las diapositivas las pinta el carrusel, asi que hay que esperar a
       que existan y despues seguir sus cambios de clase. */
    new MutationObserver(sincroniza).observe(escenaVideo, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['class']
    });
    enEscritorio.addEventListener('change', sincroniza);
    sincroniza();
  }

  /* ---------- Formulario del banner: entra con el primer scroll ----------
     Al cargar, el banner se ve entero -video incluido- sin la tarjeta
     encima. Con el primer gesto (rueda, scroll, tecla o toque) entra el
     formulario con su animacion de siempre y ya no se vuelve a ocultar.

     Y si nadie se mueve, entra solo a los 4,5 s: el formulario es lo
     que convierte en el banner, y quien llega de un anuncio y se queda
     mirando sin hacer scroll no lo veria nunca. El tiempo da para ver
     el arranque del video sin dejar el lado derecho vacio demasiado.
     Solo pinta en escritorio: en movil la tarjeta es un emergente y la
     regla que la esconde vive en una media query de 821 para arriba.

     Si se llega con la pagina ya bajada (recarga a mitad) o con #form,
     no se espera: el formulario sale desde el principio. */
  const heroForm = $('.hero');
  const ESPERA_FORM = 4500;
  let formEnEspera = false;
  let relojForm = null;

  function revelaForm() {
    if (!formEnEspera) return;
    formEnEspera = false;
    clearTimeout(relojForm);
    heroForm.classList.remove('form-espera');
    ['scroll', 'wheel', 'touchmove', 'keydown'].forEach((ev) =>
      window.removeEventListener(ev, revelaForm));
  }

  if (heroForm && $('.lead-card', heroForm) &&
      window.scrollY < 10 && location.hash !== '#form') {
    formEnEspera = true;
    heroForm.classList.add('form-espera');
    ['scroll', 'wheel', 'touchmove', 'keydown'].forEach((ev) =>
      window.addEventListener(ev, revelaForm, { passive: true }));
    relojForm = setTimeout(revelaForm, ESPERA_FORM);
  }

  /* ============================================================
     1b. NAVEGACIÓN CON DROPDOWNS
     ============================================================ */

  const mainNav = $('#mainNav');
  const menuNav = $('#menuNav');

  /* Agrupa carreras o cursos por su area, respetando el orden del array
     de areas. Las areas sin ningun item no se pintan. Mismo panel para
     los dos: solo cambian las listas de origen. */
  function grupos(tipo) {
    const cfg = {
      carreras: { areas: (typeof AREAS !== 'undefined') ? AREAS : [],
                  items: (typeof CARRERAS !== 'undefined') ? CARRERAS : [] },
      cursos:   { areas: (typeof AREAS_CURSOS !== 'undefined') ? AREAS_CURSOS : [],
                  items: (typeof CURSOS !== 'undefined') ? CURSOS : [] },
      idiomas:  { areas: (typeof AREAS_IDIOMAS !== 'undefined') ? AREAS_IDIOMAS : [],
                  items: (typeof IDIOMAS_CURSO !== 'undefined') ? IDIOMAS_CURSO : [] },
      escuela:  { areas: (typeof AREAS_ESCUELA !== 'undefined') ? AREAS_ESCUELA : [],
                  items: (typeof ESCUELA !== 'undefined') ? ESCUELA : [] },
      admision: { areas: (typeof AREAS_ADMISION !== 'undefined') ? AREAS_ADMISION : [],
                  items: (typeof ADMISION_TIPOS !== 'undefined') ? ADMISION_TIPOS : [] }
    }[tipo] || { areas: [], items: [] };
    return cfg.areas
      .map((a) => ({ label: a.label, icon: a.icon, items: cfg.items.filter((c) => c.cat === a.slug) }))
      .filter((a) => a.items.length);
  }

  if (typeof MENU !== 'undefined') {
    if (mainNav) {
      mainNav.innerHTML = MENU.map((m, i) => {
        if (!m.items && !m.auto) return `<a class="nav-link" href="${esc(m.url)}">${esc(m.label)}</a>`;

        // Un solo grupo (Idiomas) -> panel compacto bajo su boton, no el
        // panel ancho centrado sobre la pildora.
        const compacto = m.auto && grupos(m.auto).length === 1;

        const cuerpo = m.auto
          ? `${grupos(m.auto).map((a) => `
                <div class="mega-col">
                  <p class="mega-area">
                    <span class="mega-ico" aria-hidden="true">${ico(a.icon)}</span>${esc(a.label)}
                  </p>
                  ${a.items.map((c) => `<a role="menuitem" href="${esc(c.url || '#')}">${esc(c.nombre)}${c.nuevo ? ' <span class="tag-nuevo">Nuevo</span>' : ''}</a>`).join('')}
                </div>`).join('')}
             ${m.nota ? `<p class="mega-nota">${m.nota.icono ? `<span class="mega-nota-ico" aria-hidden="true">${ico(m.nota.icono)}</span>` : ''}<span>${esc(m.nota.texto)}</span></p>` : ''}`
          : m.items.map((it) => `<a role="menuitem" href="${esc(it.url)}"${it.destacado ? ' class="is-cta"' : ''}>${esc(it.label)}</a>`).join('');

        return `
          <div class="nav-item${m.auto && !compacto ? ' has-mega' : ''}">
            <button class="nav-link nav-toggle" type="button"
                    aria-expanded="false" aria-controls="drop-${i}">
              ${esc(m.label)}<span class="caret" aria-hidden="true">${ico('caret')}</span>
            </button>
            <div class="drop${m.auto ? ' drop-mega' : ''}${compacto ? ' is-compact' : ''}" id="drop-${i}" role="menu">
              ${cuerpo}
            </div>
          </div>`;
      }).join('');
    }

  }

  /* Abrir / cerrar dropdowns de escritorio */
  function closeDrops(except) {
    $$('.nav-item.is-open').forEach((el) => {
      if (el === except) return;
      el.classList.remove('is-open');
      const t = $('.nav-toggle', el);
      if (t) t.setAttribute('aria-expanded', 'false');
    });
  }

  if (mainNav) {
    mainNav.addEventListener('click', (e) => {
      const btn = e.target.closest('.nav-toggle');
      if (!btn) return;
      const item = btn.parentElement;
      const open = !item.classList.contains('is-open');
      closeDrops(item);
      item.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
    });

    // El hover abre en escritorio; el foco de teclado también
    mainNav.addEventListener('focusout', (e) => {
      const item = e.target.closest('.nav-item');
      if (item && !item.contains(e.relatedTarget)) {
        item.classList.remove('is-open');
        $('.nav-toggle', item).setAttribute('aria-expanded', 'false');
      }
    });
    $$('.drop a', mainNav).forEach((a) => a.addEventListener('click', () => closeDrops()));
  }

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.nav-item')) closeDrops();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeDrops();
  });

  /* ============================================================
     1c. MENU DESPLEGADO - mapa del sitio + buscador
     ============================================================
     Se arma desde MENU_PANEL para que las cinco paginas muestren
     exactamente lo mismo sin repetir el marcado en cada HTML. */

  /* Nombre del archivo que se esta viendo, para marcar donde estas.
     Una ruta que acaba en / es el index. */
  const pagActual = (location.pathname.split('/').pop() || 'index.html').toLowerCase();

  if (menuNav && typeof MENU_PANEL !== 'undefined') {
    /* Areas de carrera, para llegar a lo que se busca sin pasar por el
       listado entero. El enlace lleva la area en la direccion y la
       pagina de carreras abre ya filtrada. */
    const areasMenu = (typeof AREAS !== 'undefined') ? AREAS : [];
    const hayNueva = (typeof CARRERAS !== 'undefined') && CARRERAS.some((c) => c.nuevo);

    menuNav.innerHTML = MENU_PANEL.columnas.map((c) => `
      <div class="sm-col">
        <p class="sm-col-t">${esc(c.titulo)}</p>
        ${c.items.map((it) => {
          const archivo = it.url.split('#')[0].toLowerCase();
          // Solo se marca el enlace a la pagina entera. Los que llevan a
          // una seccion (index.html#sedes) no: no estas "en" Sedes.
          const aqui = archivo === pagActual && it.url.indexOf('#') === -1;
          const nueva = hayNueva && archivo === 'carreras-semipresenciales.html';
          return `<a href="${esc(it.url)}"${aqui ? ' aria-current="page"' : ''}>${esc(it.label)}${nueva ? ' <span class="tag-nuevo">Nuevo</span>' : ''}</a>`;
        }).join('')}
        ${c.admision && typeof ADMISION_TIPOS !== 'undefined' && ADMISION_TIPOS.length ? `
          <p class="sm-sub-t">Admisión</p>
          ${ADMISION_TIPOS.map((it) => `<a href="${esc(it.url)}">${esc(it.nombre)}</a>`).join('')}` : ''}
        ${c.areas && areasMenu.length ? `
          <p class="sm-sub-t">Por área</p>
          <div class="sm-areas">
            ${areasMenu.map((a) => `<a href="carreras-semipresenciales.html?area=${esc(a.slug)}">${esc(a.label)}</a>`).join('')}
          </div>` : ''}
      </div>`).join('');

    const menuSide = $('#menuSide');
    if (menuSide) {
      const ad = MENU_PANEL.admision;
      const t  = MENU_PANEL.tarjeta;
      menuSide.innerHTML = `
        ${ad ? `
        <div class="sm-cta">
          <p class="sm-cta-t">${esc(ad.titulo)}</p>
          <p class="sm-cta-p">${esc(ad.texto)}</p>
          <a class="btn btn-pill sm-cta-btn" href="${esc(ad.url)}">
            <span>${esc(ad.cta)}</span>
            <span class="sm-fl" aria-hidden="true">${ico('flecha-circulo')}</span>
          </a>
        </div>` : ''}
        ${t ? `
        <div class="sm-card">
          <span class="sm-card-ico" aria-hidden="true">${ico(t.icono)}</span>
          <div class="sm-card-txt">
            <p class="sm-card-t">${esc(t.titulo)}</p>
            <a class="sm-card-link" href="${esc(t.url)}">${esc(t.cta)}</a>
          </div>
        </div>` : ''}`;
    }

    const menuContacto = $('#menuContacto');
    if (menuContacto) {
      const vias = [MENU_PANEL.whatsapp, MENU_PANEL.telefono].filter(Boolean);
      menuContacto.innerHTML = vias.map((v) => `
        <a class="sm-via" href="${esc(v.url)}"${v.url.indexOf('http') === 0 ? ' target="_blank" rel="noopener"' : ''}>
          <span class="sm-via-ico" aria-hidden="true">${ico(v.icono)}</span>
          <span class="sm-via-txt"><b>${esc(v.texto)}</b>${v.dato ? `<span>${esc(v.dato)}</span>` : ''}</span>
        </a>`).join('');
    }

    const menuRedes = $('#menuRedes');
    if (menuRedes && MENU_PANEL.redes) {
      menuRedes.innerHTML = MENU_PANEL.redes.map((r) =>
        `<li><a href="${esc(r.url)}" aria-label="${esc(r.nombre)}" target="_blank" rel="noopener">${ico(r.icono)}</a></li>`
      ).join('');
    }

  }

  /* ============================================================
     2. MENÚ LATERAL
     ============================================================ */
  const burger  = $('#burger');
  const menu    = $('#mobileMenu');

  /* Lo consulta el header para no esconderse con el menu desplegado */
  menuLateralAbierto = () => menu.classList.contains('is-open');

  function setMenu(open) {
    if (open) mostrarMenu();
    menu.classList.toggle('is-open', open);
    burger.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open ? 'hidden' : '';

    if (open) {
      menu.scrollTop = 0;
      $('#menuClose').focus();
    } else if (menu.contains(document.activeElement)) {
      // Solo se devuelve el foco si estaba dentro del menu: al cerrarse
      // por un enlace ya se esta navegando y robarlo seria un salto raro.
      burger.focus();
    }
  }

  /* El menu tapa la pagina, pero el tabulador la seguia recorriendo por
     detras: sin esto el foco desaparecia de la vista. */
  menu.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const focos = $$('a[href], button:not([disabled])', menu)
      .filter((el) => el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    if (!focos.length) return;
    const primero = focos[0], ultimo = focos[focos.length - 1];
    if (e.shiftKey && document.activeElement === primero) {
      e.preventDefault(); ultimo.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault(); primero.focus();
    }
  });
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
  $('#menuClose').addEventListener('click', () => setMenu(false));
  // Delegado: los enlaces se pintan despues, no existen al enganchar
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('is-open')) setMenu(false);
  });

  /* ============================================================
     2b. FORMULARIO EMERGENTE (movil)
     ============================================================
     La tarjeta es la misma de siempre: no se mueve del DOM ni se
     duplica, solo cambia de sitio por CSS. Asi todo lo que ya tiene
     enganchado -desplegables a medida, validacion, envio- sigue
     funcionando sin tocar una linea. */
  /* ---- Etiqueta del boton de registro y menu de WhatsApp ---- */
  if (typeof FLOTANTES !== 'undefined') {
    const txtReg = $('#txtRegistro');
    if (txtReg && FLOTANTES.registro) {
      txtReg.innerHTML = `<span>${esc(FLOTANTES.registro.etiqueta)}</span>`;
      const btnReg = txtReg.closest('.floater-form');
      if (btnReg) {
        btnReg.setAttribute('aria-label', FLOTANTES.registro.etiqueta);
        /* Se mide el ancho real del texto para que la apertura termine
           justo donde acaba la palabra.

           Se mide con un Range sobre el texto y no con scrollWidth: la
           etiqueta vive dentro de una caja con max-width:0, asi que
           mientras esta cerrada el navegador da anchos que no valen y la
           medida se quedaba con el ancho que hubiera en ese momento. El
           Range devuelve lo que ocupa la linea de texto tal cual, este
           la pastilla abierta o cerrada.

           Hay que repetirla: la tipografia tarda en llegar y el cuerpo
           de letra cambia en movil, de modo que una sola medida se queda
           corta y el texto sale cortado. */
        const mide = () => {
          const linea = txtReg.firstElementChild;
          if (!linea) return;
          const r = document.createRange();
          r.selectNodeContents(linea);
          const aire = parseFloat(getComputedStyle(linea).paddingRight) || 0;
          const ancho = Math.ceil(r.getBoundingClientRect().width + aire);
          if (ancho > 0) btnReg.style.setProperty('--wtxt', ancho + 'px');
        };
        mide();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(mide);
        window.addEventListener('load', mide);
        window.addEventListener('resize', mide, { passive: true });
        /* Y justo antes de abrirla, por si el ancho cambio sin que
           saltara ninguno de los avisos de arriba. */
        btnReg.addEventListener('pointerenter', mide);
        btnReg.addEventListener('focus', mide);
      }
    }

    const waBtn  = $('#abrirWa');
    const waMenu = $('#waMenu');
    // Una pagina puede pedir su propio WhatsApp (data-wa en el body)
    const waPagina = FLOTANTES.whatsappPagina && FLOTANTES.whatsappPagina[document.body.dataset.wa];
    if (waBtn && waMenu && (waPagina || FLOTANTES.whatsapp)) {
      const wa = waPagina || FLOTANTES.whatsapp;
      waMenu.innerHTML = (wa.opciones || []).map((o) => {
        /* Manda el enlace corto de wa.link si lo hay; si no, se arma el
           de siempre con el numero y el mensaje. */
        const num = (o.numero || wa.numero || '').replace(/\D/g, '');
        const url = o.url || ('https://wa.me/' + num +
          (o.texto ? '?text=' + encodeURIComponent(o.texto) : ''));
        return `<a class="wa-op" role="menuitem" href="${esc(url)}" target="_blank" rel="noopener">
                  ${ico('whatsapp')}<span>${esc(o.label)}</span>
                </a>`;
      }).join('');

      function abreWa(v) {
        waMenu.hidden = !v;
        waBtn.setAttribute('aria-expanded', String(v));
      }
      waBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        abreWa(waMenu.hidden);
      });
      // Pulsar fuera o Escape lo cierra
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.wa-caja')) abreWa(false);
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') abreWa(false);
      });
      // Al elegir una opcion se abre WhatsApp: el menu ya no pinta nada
      waMenu.addEventListener('click', () => abreWa(false));
    }
  }

  /* Pastilla del formulario plegada al bajar y abierta al subir (o
     arriba del todo). La clase solo pinta en movil y tableta (CSS). El
     margen de 4px evita que tiemble con el rebote del scroll tactil. */
  if ($('.floater-form')) {
    let ultimoY = window.scrollY;
    window.addEventListener('scroll', () => {
      const y = window.scrollY;
      if (y < 200) document.body.classList.remove('floater-plegado');
      else if (y > ultimoY + 4) document.body.classList.add('floater-plegado');
      else if (y < ultimoY - 4) document.body.classList.remove('floater-plegado');
      ultimoY = y;
    }, { passive: true });
  }

  const abrirForm  = $('#abrirForm');
  const cerrarForm = $('#cerrarForm');
  const formVelo   = $('#formVelo');
  const tarjetaForm = $('.lead-card');

  /* En las paginas que no llevan formulario propio -carreras, cursos e
     idiomas- se va al del inicio, que lo abre al llegar con #form. */
  const destinoForm = (typeof FLOTANTES !== 'undefined' && FLOTANTES.registro &&
                       FLOTANTES.registro.url) || 'index.html#form';

  function vaAlForm() { window.location.href = destinoForm; }

  if (abrirForm && !tarjetaForm) abrirForm.addEventListener('click', vaAlForm);

  /* Los demas "pedir informacion" -boton de la cabecera, el del menu,
     el del cierre- abren el formulario de la propia pagina si lo tiene,
     igual que el flotante. Asi en Logistica no se sale de la carrera.
     Sin formulario en la pagina, el enlace sigue a index.html#form.
     El enlace del popup ya lo resuelve el mismo (defaultPrevented). */
  if (abrirForm && tarjetaForm) {
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-abre-form], a[href="#form"], a[href="index.html#form"]');
      if (!a || e.defaultPrevented) return;
      e.preventDefault();
      abrirForm.click();
    });
  }

  /* El formulario se abre siempre como emergente, en movil y en
     escritorio. En escritorio antes se desplazaba la pagina hasta la
     tarjeta, y eso fallaba de tres maneras: desde el pie del inicio te
     subia hasta arriba, en Logistica parecia no hacer nada (la tarjeta
     ya estaba a la vista) y en tableta te bajaba hasta el final. Las
     reglas que sacan la tarjeta de su sitio estan en el CSS
     (body.form-abierto); aqui solo se abre, se cierra y se cuida el foco. */
  if (abrirForm && formVelo && tarjetaForm) {
    let formDesde = null;
    let relojCierre = 0;

    function abreForm() {
      formDesde = document.activeElement;
      // En el inicio la tarjeta espera oculta al primer scroll
      revelaForm();
      clearTimeout(relojCierre);
      document.body.classList.remove('form-cerrando');
      /* Al bloquear el scroll desaparece la barra y toda la pagina se
         ensanchaba de golpe por detras del velo; se compensa su ancho. */
      const barra = window.innerWidth - document.documentElement.clientWidth;
      if (barra > 0) document.body.style.paddingRight = barra + 'px';
      document.body.classList.add('form-abierto');
      formVelo.hidden = false;
      document.body.style.overflow = 'hidden';
      abrirForm.setAttribute('aria-expanded', 'true');
      tarjetaForm.scrollTop = 0;
      const primero = $('input, select, button', tarjetaForm);
      if (primero) primero.focus({ preventScroll: true });
    }

    function cierraForm() {
      if (!document.body.classList.contains('form-abierto')) return;
      /* form-cerrando deja la tarjeta centrada mientras se desvanece; sin
         ella volvia a su sitio de golpe con el velo todavia encima. */
      document.body.classList.add('form-cerrando');
      document.body.classList.remove('form-abierto');
      /* El velo se apaga con transicion, asi que se oculta al final y no
         de golpe: si se quita el hidden ahora desaparece de una y la
         tarjeta se queda sola desvaneciendose sobre la pagina. */
      relojCierre = setTimeout(() => {
        document.body.classList.remove('form-cerrando');
        if (!document.body.classList.contains('form-abierto')) formVelo.hidden = true;
      }, 240);
      document.body.style.overflow = '';
      document.body.style.paddingRight = '';
      abrirForm.setAttribute('aria-expanded', 'false');
      if (formDesde && document.contains(formDesde)) formDesde.focus({ preventScroll: true });
      formDesde = null;
    }

    abrirForm.addEventListener('click', abreForm);
    if (cerrarForm) cerrarForm.addEventListener('click', cierraForm);
    formVelo.addEventListener('click', cierraForm);
    document.addEventListener('keydown', (e) => {
      // Escape cierra, salvo que lo este usando un desplegable abierto
      if (e.key === 'Escape' && !$('.lead-card .field.is-open')) cierraForm();
    });

    /* Se llega con #form desde el flotante de carreras, cursos e
       idiomas, que no llevan formulario propio: se abre al entrar. */
    if (location.hash === '#form') abreForm();
  }

  /* El carril de sedes de "Por que SISE" usa este mismo componente,
     asi que se llena antes de montarlo. */
  const sedesRail = $('.nos-sedes');
  if (sedesRail && typeof SEDES !== 'undefined') {
    sedesRail.innerHTML = SEDES.map((x) => `
      <div class="lab-slide" style="background-image:url('${esc(x.img)}')">
        <span class="lab-nombre">${esc(x.nombre)}</span>
      </div>`).join('');
  }

  /* ============================================================
     2d. CARRILES HORIZONTALES
     ============================================================
     El carril se desplazaba solo con gesto tactil: con raton la rueda
     mueve la pagina en vertical y no habia ni puntos ni arrastre, asi
     que en escritorio parecia roto. Se le anaden las dos cosas.

     Lo usan los laboratorios, las sedes y la linea de tiempo de "Por
     que SISE", asi que recibe por parametro el carril, su barra de
     flechas y de que son sus hijos. */
  function montaCarril(rail, nav, selHijo, etqAnt, etqSig) {
    if (!rail || !nav) return;
    const slides = $$(selHijo, rail);
    if (slides.length < 2) return;

    const flecha = (dir, etiqueta, d) =>
      `<button class="labs-flecha" type="button" data-dir="${dir}" aria-label="${etiqueta}">
         <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none"
              stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
              stroke-linejoin="round"/></svg>
       </button>`;
    nav.innerHTML =
      flecha(-1, etqAnt, 'M15 5l-7 7 7 7') +
      flecha(1,  etqSig, 'M9 5l7 7-7 7');
    const botones = $$('.labs-flecha', nav);

    const paso = () => slides[1].offsetLeft - slides[0].offsetLeft;

    /* Las flechas se apagan en los extremos. El final no es "el ultimo
       hijo" sino "ya no queda nada por desplazar": con hijos estrechos
       caben varios a la vez y el carril llega al tope antes. */
    function marca() {
      const resto = rail.scrollWidth - rail.clientWidth;
      botones[0].disabled = rail.scrollLeft <= 2;
      botones[1].disabled = rail.scrollLeft >= resto - 2;
    }

    botones.forEach((b) => b.addEventListener('click', () => {
      rail.scrollBy({ left: paso() * Number(b.dataset.dir), behavior: 'smooth' });
    }));

    marca();
    rail.addEventListener('scroll', marca, { passive: true });
    addEventListener('resize', marca);
    /* La primera medida se toma antes de que el navegador haya
       terminado de colocar el carril, y entonces scrollWidth es igual
       al ancho visible: las dos flechas nacian apagadas. Se vuelve a
       medir en el siguiente fotograma y al acabar de cargar, cuando
       las fotos y las tipografias ya han movido lo que tenian que
       mover. */
    requestAnimationFrame(marca);
    addEventListener('load', marca);

    /* Arrastre con el raton. El umbral de 4px evita que un clic
       normal se interprete como arrastre. */
    let baja = false, x0 = 0, s0 = 0, movido = false;
    rail.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;   // el tactil ya lo hace el navegador
      baja = true; movido = false;
      x0 = e.clientX; s0 = rail.scrollLeft;
      /* Capturar el puntero puede fallar si para cuando llega aqui ya
         se solto: no es motivo para tirar el resto del gesto. */
      try { rail.setPointerCapture(e.pointerId); } catch (_) {}
    });
    rail.addEventListener('pointermove', (e) => {
      if (!baja) return;
      const d = e.clientX - x0;
      if (!movido && Math.abs(d) > 4) { movido = true; rail.classList.add('is-dragging'); }
      if (movido) rail.scrollLeft = s0 - d;
    });
    /* Al soltar, el carril se coloca en el hijo mas cercano.

       Sin esto se quedaba a medio camino: el enganche esta en
       "proximity" -que solo ajusta si ya estas cerca- y ademas se
       desactiva durante el arrastre para que siga al raton. Asi que al
       soltar no habia nada que terminara el gesto. */
    const encaja = () => {
      const x = rail.scrollLeft;
      let cerca = slides[0], dist = Infinity;
      slides.forEach((sl) => {
        const d = Math.abs((sl.offsetLeft - slides[0].offsetLeft) - x);
        if (d < dist) { dist = d; cerca = sl; }
      });
      rail.scrollTo({ left: cerca.offsetLeft - slides[0].offsetLeft, behavior: 'smooth' });
    };

    const suelta = () => {
      if (!baja) return;
      baja = false;
      rail.classList.remove('is-dragging');
      if (movido) encaja();
    };
    rail.addEventListener('pointerup', suelta);
    rail.addEventListener('pointercancel', suelta);
  }

  montaCarril($('#labsRail'), $('#labsNav'), '.lab-slide',
              'Foto anterior', 'Foto siguiente');

  /* ============================================================
     3. REVEAL AL HACER SCROLL
     ============================================================ */
  /* Barrido por scroll en lugar de IntersectionObserver: así también se
     muestran los bloques que quedaron por encima tras un salto de ancla
     o un scroll instantáneo (el IO no dispara en ese caso). */
  let pending = $$('.reveal');

  /* Sin candado de requestAnimationFrame: si el navegador deja de emitir
     frames (pestaña en segundo plano, vista incrustada), el candado se
     queda en true y el barrido no vuelve a ejecutarse nunca; los bloques
     se quedan invisibles para siempre. El cálculo es una sola medida por
     elemento pendiente, no hace falta estrangularlo. */
  function sweepReveal() {
    if (!pending.length) return;
    const limit = window.innerHeight * 0.9;
    pending = pending.filter((el) => {
      if (el.getBoundingClientRect().top >= limit) return true;
      el.classList.add('is-in');
      return false;
    });
    if (!pending.length) window.removeEventListener('scroll', sweepReveal);
  }

  window.addEventListener('scroll', sweepReveal, { passive: true });
  window.addEventListener('resize', sweepReveal, { passive: true });
  sweepReveal();
  // Red de seguridad: al terminar de cargar puede haber cambiado el alto
  window.addEventListener('load', sweepReveal);

  /* La lista de pendientes se arma una sola vez, aqui arriba. Lo que
     el guion pinta despues -una rejilla, una linea de tiempo- nace
     fuera de esa lista y se quedaria invisible para siempre, asi que
     tiene que apuntarse a mano con esto. */
  function revelarNuevos(ctx) {
    const nuevos = $$('.reveal', ctx).filter((el) => !el.classList.contains('is-in'));
    if (!nuevos.length) return;
    pending = pending.concat(nuevos);
    window.addEventListener('scroll', sweepReveal, { passive: true });
    sweepReveal();
  }

  /* La parte roja de los titulos se reescribe con rotulador: el <em> de
     cada titulo de seccion y la linea grande de Sedes. Se duplica aqui
     y no en el HTML para no copiar cada titulo dos veces en diez
     paginas; la copia de rotulador va oculta a lectores de pantalla.
     Es un guiño, no un estado: cuando el titulo entra en pantalla (pasa
     del 75% del alto) la cortina lo reescribe en .7s, se queda dos
     segundos y vuelve a la Barlow con la cortina al reves. Si sale de la
     pantalla y vuelve a entrar, se repite. Con movimiento reducido no se
     hace: el titulo se queda en Barlow. */
  const rotulas = $$('.section-title em, .sedes-title .lg').map((h) => {
    const original = h.innerHTML;
    h.innerHTML = `<span class="rotula"><span class="rotula-a">${original}</span>`
                + `<span class="rotula-b" aria-hidden="true">${original}</span></span>`;
    return h.firstElementChild;
  });
  if (rotulas.length && !reduceMotion) {
    const ENTRA = 0.75;     // fraccion del alto de pantalla que dispara
    const BARRIDO = 700;    // ms de cortina, igual que la transicion del CSS
    const ESTANCIA = 2000;  // ms que se queda en rotulador
    const ESPERA = 300;     // deja terminar el fundido de entrada antes
    const sweepRotula = () => {
      const alto = window.innerHeight;
      rotulas.forEach((el) => {
        const r = el.getBoundingClientRect();
        const estado = el.dataset.rotula || 'listo';
        if (estado === 'listo' && r.top < alto * ENTRA && r.bottom > 0) {
          el.dataset.rotula = 'activo';
          setTimeout(() => el.style.setProperty('--p', '1'), ESPERA);
          setTimeout(() => {
            el.style.setProperty('--p', '0');
            el.dataset.rotula = 'hecho';
          }, ESPERA + BARRIDO + ESTANCIA);
        } else if (estado === 'hecho' && (r.top > alto || r.bottom < 0)) {
          // Ya ha salido de la pantalla: se rearma para la proxima vez
          el.dataset.rotula = 'listo';
        }
      });
    };
    window.addEventListener('scroll', sweepRotula, { passive: true });
    window.addEventListener('resize', sweepRotula, { passive: true });
    window.addEventListener('load', sweepRotula);
    sweepRotula();
  }

  /* ============================================================
     4. CARRERAS — grilla + filtros
     ============================================================ */
  const grid = $('#careerGrid');

  /* Datos por tipo de oferta. La misma grilla sirve para carreras,
     cursos e idiomas segun el data-tipo del contenedor. */
  function datosDe(tipo) {
    return {
      carreras: { areas: (typeof AREAS !== 'undefined') ? AREAS : [],
                  items: (typeof CARRERAS !== 'undefined') ? CARRERAS : [] },
      cursos:   { areas: (typeof AREAS_CURSOS !== 'undefined') ? AREAS_CURSOS : [],
                  items: (typeof CURSOS !== 'undefined') ? CURSOS : [] },
      idiomas:  { areas: (typeof AREAS_IDIOMAS !== 'undefined') ? AREAS_IDIOMAS : [],
                  items: (typeof IDIOMAS_CURSO !== 'undefined') ? IDIOMAS_CURSO : [] },
      escuela:  { areas: (typeof AREAS_ESCUELA !== 'undefined') ? AREAS_ESCUELA : [],
                  items: (typeof ESCUELA !== 'undefined') ? ESCUELA : [] }
    }[tipo] || { areas: [], items: [] };
  }

  /* Una etiqueta por modalidad: "3 años semi", "2 años virtual" */
  function etiquetasModalidad(c) {
    const base = (typeof DURACION_POR_MODALIDAD !== 'undefined') ? DURACION_POR_MODALIDAD : {};
    const corto = (typeof MODALIDAD_CORTA !== 'undefined') ? MODALIDAD_CORTA : {};

    if (!Array.isArray(c.modalidades)) {
      return c.modalidad ? `<div class="cc-tags"><span class="cc-tag">${esc(c.modalidad)}</span></div>` : '';
    }
    const tags = c.modalidades.map((m, i) => {
      const dur = (c.duraciones && c.duraciones[m]) || base[m] || '';
      const nom = corto[m] || m;
      return `<span class="cc-tag t-${i % 2}">${esc(dur ? `${dur} ${nom}` : nom)}</span>`;
    });
    return `<div class="cc-tags">${tags.join('')}</div>`;
  }

  /* Icono del area de una tarjeta, buscado en las tres listas. */
  function iconoArea(c) {
    const listas = [
      (typeof AREAS !== 'undefined') ? AREAS : [],
      (typeof AREAS_CURSOS !== 'undefined') ? AREAS_CURSOS : [],
      (typeof AREAS_IDIOMAS !== 'undefined') ? AREAS_IDIOMAS : []
    ];
    for (const l of listas) {
      const a = l.find((x) => x.slug === c.cat);
      if (a && ico(a.icon)) return ico(a.icon);
    }
    return '';
  }

  /* Resumen de la tarjeta: el propio del curso o, si no lo trae, el de
     su area. */
  function resumenDe(c) {
    if (c.resumen) return c.resumen;
    const porArea = (typeof RESUMEN_AREA_CURSOS !== 'undefined') ? RESUMEN_AREA_CURSOS : {};
    return porArea[c.cat] || '';
  }

  /* Tarjeta de catalogo: foto, nombre, resumen y dos acciones, ver el
     curso o apartarlo. Es un article y no un enlace entero porque
     dentro hay dos botones. */
  const ICO_CARRO = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h7.4a2 2 0 0 0 2-1.6L20 7H6"/>
        <circle cx="10" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/>
      </svg>`;
  /* Duracion por defecto del catalogo. Un curso puede traer la suya en
     data.js con "horas" y entonces manda la del curso. */
  const HORAS_CURSO = 72;

  function cursoHTML(c, i) {
    const resumen = resumenDe(c);
    return `
      <article class="curso-card" data-cat="${esc(c.cat)}" style="animation-delay:${i * 50}ms">
        <div class="curso-media">
          ${c.nuevo ? '<span class="curso-nuevo">Nuevo</span>' : ''}
          <!-- Debajo de la foto: si el archivo no existe, el navegador
               deja el fondo transparente y asoma el icono del area. -->
          <div class="curso-vacia" aria-hidden="true">${iconoArea(c) || ico('carrera')}</div>
          ${imgDe(c) ? `<div class="curso-img" ${attrFondo(imgDe(c), i < 3)}></div>` : ''}
        </div>
        <div class="curso-body">
          <h3 class="curso-nombre">${esc(c.nombre)}</h3>
          <!-- Solo se pinta el texto propio del curso. El generico por
               area se repetia igual en todas las tarjetas de un area y
               se leia como relleno. -->
          ${resumen ? `<p class="curso-desc">${esc(resumen)}</p>` : ''}

          <!-- Duracion. Todos los cursos son de 72 horas academicas; el
               que algun dia sea distinto solo tiene que traer su propio
               "horas" en data.js. El area no se pinta: ya la eligio el
               visitante en el filtro de arriba. -->
          <p class="curso-dato">${ico('duracion')}${esc(c.horas || HORAS_CURSO)} horas acad&eacute;micas</p>

          <div class="curso-acciones">
            <a class="btn btn-pill curso-ver" href="${esc(c.url || '#')}">Ver curso</a>
            <button class="curso-add" type="button" data-curso="${esc(c.nombre)}"
                    aria-label="A&ntilde;adir ${esc(c.nombre)} a mi selecci&oacute;n">${ICO_CARRO}</button>
          </div>
        </div>
      </article>`;
  }

  /* El icono de la tarjeta es el de su area (el mismo del menu), no uno
     por carrera: de las 26 solo 7 traian icono propio de Figma y el
     resto salia con un birrete generico, asi que la rejilla mezclaba
     dos estilos. El icono propio queda como respaldo por si alguna
     carrera no tuviera area. */
  function cardHTML(c, i) {
    const icon = iconoArea(c) || ico(c.icon) || ico('carrera');
    return `
      <a class="career-card" href="${esc(c.url || '#')}" data-cat="${esc(c.cat)}" style="animation-delay:${i * 60}ms">
        <div class="cc-top">
          <div class="cc-media">
            ${c.nuevo ? '<span class="cc-nuevo">Nuevo</span>' : ''}
            <div class="cc-vacia" aria-hidden="true">${iconoArea(c) || icon}</div>
            ${imgDe(c) ? `<div class="cc-img" ${attrFondo(imgDe(c), i < 4)}></div>` : ''}
          </div>
          <span class="cc-go" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M8 16 16 8m0 0H9.5M16 8v6.5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </span>
        </div>
        <div class="cc-body">
          <div class="cc-head">
            <span class="cc-icon">${icon}</span>
            <h3 class="cc-name">${esc(c.nombre)}</h3>
          </div>
          ${c.descripcion ? `<p class="cc-desc">${esc(c.descripcion)}</p>` : ''}
          ${etiquetasModalidad(c)}
        </div>
      </a>`;
  }

  /* Solo corre donde hay grilla (paginas internas). En el home no existe. */
  if (grid) {
    const TIPO = grid.dataset.tipo || 'carreras';
    const D = datosDe(TIPO);
    /* Paginas por modalidad: data-modalidad deja solo las carreras que
       la ofrecen, y en la tarjeta solo su etiqueta. */
    const MOD = grid.dataset.modalidad;
    if (MOD) {
      D.items = D.items
        .filter((c) => !Array.isArray(c.modalidades) || c.modalidades.includes(MOD))
        .map((c) => Array.isArray(c.modalidades) ? { ...c, modalidades: [MOD] } : c);
    }
    const cajaChips = $('#areaChips');

    /* filter admite una sola area (las paginas de carreras, con sus
       pastillas) o una lista de areas (el catalogo, con sus casillas).
       Lista vacia o 'todas' es no filtrar. */
    function render(filter) {
      const areas = Array.isArray(filter)
        ? filter
        : (!filter || filter === 'todas') ? [] : [filter];
      let list = areas.length
        ? D.items.filter((c) => areas.includes(c.cat))
        : D.items;
      if (typeof window.__filtraCatalogo === 'function') list = window.__filtraCatalogo(list);
      const plantilla = TIPO === 'cursos' ? cursoHTML : cardHTML;
      grid.innerHTML = list.length
        ? list.map(plantilla).join('')
        : '<p class="grid-empty">Pronto publicaremos esta area.</p>';
      // Con una o dos tarjetas la fila se centra en vez de dejar un hueco
      grid.classList.toggle('is-corta', list.length > 0 && list.length < 3);
      const cuenta = $('#tiendaCuenta');
      if (cuenta) {
        let donde = '';
        if (areas.length === 1) {
          const area = D.areas.find((a) => a.slug === areas[0]);
          if (area) donde = ` en ${area.label}`;
        } else if (areas.length > 1) {
          donde = ` en ${areas.length} categor\u00edas`;
        }
        cuenta.textContent = list.length
          ? `${list.length} ${list.length === 1 ? 'curso' : 'cursos'}` + donde
          : 'Ning\u00fan curso con ese nombre';
      }
      observarNuevos(grid);
      if (typeof window.__pintaCarrito === 'function') window.__pintaCarrito();
    }
    // Se expone para el repintado al cruzar el punto de corte movil
    window.__render = render;

    /* ---- Barra lateral del catalogo ----
       Nueve categorias en una fila de pastillas se salian de pantalla y
       habia que arrastrarla para ver las ultimas. En columna se ven
       todas de golpe y, al ser casillas, se pueden combinar. */
    const cajaFiltros = $('#areaFiltros');
    let areasActivas = [];

    if (cajaFiltros) {
      const conItems = D.areas.filter((a) => D.items.some((c) => c.cat === a.slug));
      const cuantos = (slug) => D.items.filter((c) => c.cat === slug).length;
      cajaFiltros.innerHTML = `
        <details class="filtros-caja" open>
          <summary class="filtros-t">Categor&iacute;as<span class="filtros-n" hidden></span></summary>
          <ul class="filtros-lista">
            ${conItems.map((a) => `
              <li>
                <label class="filtro">
                  <input type="checkbox" value="${esc(a.slug)}">
                  <span class="filtro-txt">${esc(a.label)}</span>
                  <span class="filtro-n">${cuantos(a.slug)}</span>
                </label>
              </li>`).join('')}
          </ul>
          <button class="filtros-limpia" type="button" hidden>Quitar filtros</button>
        </details>`;

      function marca() {
        const casillas = $$('input[type="checkbox"]', cajaFiltros);
        areasActivas = casillas.filter((i) => i.checked).map((i) => i.value);
        casillas.forEach((i) => i.closest('.filtro').classList.toggle('is-on', i.checked));
        const limpia = $('.filtros-limpia', cajaFiltros);
        if (limpia) limpia.hidden = areasActivas.length === 0;
        const n = $('.filtros-n', cajaFiltros);
        if (n) { n.hidden = areasActivas.length === 0; n.textContent = areasActivas.length; }
        render(areasActivas);
      }

      cajaFiltros.addEventListener('change', (e) => {
        if (e.target.matches('input[type="checkbox"]')) marca();
      });
      cajaFiltros.addEventListener('click', (e) => {
        if (!e.target.closest('.filtros-limpia')) return;
        $$('input[type="checkbox"]', cajaFiltros).forEach((i) => { i.checked = false; });
        marca();
      });

      /* En movil la lista arranca plegada: nueve categorias se comen
         media pantalla antes de ver el primer curso. */
      const caja = $('.filtros-caja', cajaFiltros);
      if (caja && window.matchMedia('(max-width:900px)').matches) caja.open = false;
    }

    // Chips: un area por cada categoria con contenido
    if (cajaChips) {
      const conItems = D.areas.filter((a) => D.items.some((c) => c.cat === a.slug));
      /* data-todas en el contenedor anade la opcion de verlo todo, y
         entonces es la que abre: en cursos, empezar por la primera area
         mostraba 2 de 33. */
      const todas = cajaChips.dataset.todas;
      /* Con data-todas-final la opcion va la ultima y no abre: en las
         carreras se empieza por la primera area, y "Todas" queda para
         quien no sabe en cual esta la suya. */
      const todasFinal = cajaChips.dataset.todasFinal !== undefined;
      const todasAbre = todas && !todasFinal;
      /* data-rico: la pastilla lleva ademas el icono del area y cuantos
         cursos tiene. Es el menu del catalogo. */
      const rico = cajaChips.dataset.rico !== undefined;
      const cuantos = (slug) => D.items.filter((c) => c.cat === slug).length;
      const pastilla = (slug, label, activa, icon, n) => `
        <button class="chip${activa ? ' is-active' : ''}" data-filter="${esc(slug)}"
                role="tab" aria-selected="${activa}">
          ${rico && icon ? `<span class="chip-ico" aria-hidden="true">${ico(icon)}</span>` : ''}
          ${esc(label)}
          ${rico ? `<span class="chip-n">${n}</span>` : ''}
        </button>`;
      cajaChips.innerHTML =
        (todasAbre ? pastilla('todas', todas, true, 'menu', D.items.length) : '') +
        conItems.map((a, n) => pastilla(a.slug, a.label, !todasAbre && n === 0, a.icon, cuantos(a.slug))).join('') +
        (todas && todasFinal ? pastilla('todas', todas, false, 'menu', D.items.length) : '');
      cajaChips.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-filter]');
        if (!btn) return;
        $$('[data-filter]', cajaChips).forEach((b) => {
          b.classList.remove('is-active'); b.setAttribute('aria-selected', 'false');
        });
        btn.classList.add('is-active'); btn.setAttribute('aria-selected', 'true');
        render(btn.dataset.filter);
      });
    }

    /* ---- Buscador y orden del catalogo ----
       Filtran sobre lo que ya dejo el area elegida. */
    const campoBusca = $('#cursoBuscar');
    const campoOrden = $('#cursoOrden');
    if (campoBusca || campoOrden) {
      const sinTildes = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      window.__filtraCatalogo = (lista) => {
        let out = lista.slice();
        const q = campoBusca ? sinTildes(campoBusca.value.trim()) : '';
        if (q.length > 1) out = out.filter((c) => sinTildes(c.nombre).includes(q));
        const orden = campoOrden ? campoOrden.value : 'destacados';
        if (orden === 'az') out.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        if (orden === 'za') out.sort((a, b) => b.nombre.localeCompare(a.nombre, 'es'));
        if (orden === 'corto') out.sort((a, b) => (a.horas || 1e9) - (b.horas || 1e9));
        return out;
      };
      const repinta = () => {
        if (cajaFiltros) return render(areasActivas);
        const activo = cajaChips ? $('.chip.is-active', cajaChips) : null;
        render(activo ? activo.dataset.filter : 'todas');
      };
      if (campoBusca) campoBusca.addEventListener('input', repinta);
      if (campoOrden) campoOrden.addEventListener('change', repinta);
    }

    /* ?area=gestion en la direccion abre esa area marcada: es lo que
       usan los accesos por area del menu desplegado. */
    const areaPedida = new URLSearchParams(location.search).get('area');
    if (areaPedida && cajaFiltros) {
      const casilla = $(`input[value="${CSS.escape(areaPedida)}"]`, cajaFiltros);
      if (casilla) {
        casilla.checked = true;
        areasActivas = [areaPedida];
        casilla.closest('.filtro').classList.add('is-on');
        const limpia = $('.filtros-limpia', cajaFiltros);
        if (limpia) limpia.hidden = false;
      }
    }
    if (areaPedida && cajaChips) {
      const chip = $(`[data-filter="${CSS.escape(areaPedida)}"]`, cajaChips);
      if (chip) {
        $$('[data-filter]', cajaChips).forEach((b) => {
          b.classList.remove('is-active'); b.setAttribute('aria-selected', 'false');
        });
        chip.classList.add('is-active'); chip.setAttribute('aria-selected', 'true');
      }
    }
    if (cajaFiltros) {
      render(areasActivas);
    } else {
      const chipInicial = cajaChips ? $('.chip.is-active', cajaChips) : null;
      render(chipInicial ? chipInicial.dataset.filter : 'todas');
    }
  }

  /* ============================================================
     4d. PORTAL DE TRANSPARENCIA — tablero de documentos
     ============================================================
     Misma mecanica que el catalogo de cursos: los tipos al costado
     en casillas que se combinan, el buscador arriba y las fichas a
     la derecha. Aqui cada ficha es un enlace al archivo. */
  const docsGrid = $('#docsGrid');

  if (docsGrid && typeof TRANSPARENCIA !== 'undefined') {
    const D = TRANSPARENCIA;
    const cajaDocs = $('#docsFiltros');
    const buscaDocs = $('#docsBuscar');
    const ordenDocs = $('#docsOrden');
    const cuentaDocs = $('#docsCuenta');
    let tiposActivos = [];

    const sinTilde = (t) => String(t || '').trim().toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    /* Hoja de papel con la esquina doblada. El rotulo va dentro, como
       en los iconos de archivo de toda la vida. */
    function hoja(tipo) {
      return `
        <span class="doc-hoja doc-hoja--${esc(tipo)}" aria-hidden="true">
          <svg viewBox="0 0 48 60" fill="none">
            <path d="M4 4a3 3 0 0 1 3-3h22l15 15v40a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V4Z"
                  fill="currentColor" fill-opacity=".1" stroke="currentColor" stroke-width="2"/>
            <path d="M29 1v12a3 3 0 0 0 3 3h12" stroke="currentColor" stroke-width="2"
                  stroke-linejoin="round"/>
          </svg>
          <span class="doc-ext">${esc(tipo)}</span>
        </span>`;
    }

    const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
                   'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

    /* La fecha se guarda ordenable -2026-03- y se enseña en castellano.
       Asi se puede ordenar por mas reciente sin pedirle a nadie que
       escriba las fechas de una manera rara. */
    function fechaTexto(f) {
      const t = String(f || '').trim();
      const m = t.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/);
      if (!m) return t;
      const anio = m[1];
      if (!m[2]) return anio;
      const mes = MESES[Number(m[2]) - 1] || '';
      const dia = m[3];
      if (!mes) return anio;
      if (dia) return Number(dia) + ' de ' + mes + ' de ' + anio;
      return mes.charAt(0).toUpperCase() + mes.slice(1) + ' ' + anio;
    }

    /* Para ordenar: el año-mes-dia rellenado, de modo que "2024" caiga
       antes que "2024-05" y no al reves. */
    function fechaClave(f) {
      const t = String(f || '').trim();
      const m = t.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/);
      if (!m) return '0000-00-00';
      return m[1] + '-' + (m[2] || '00') + '-' + (m[3] || '00');
    }

    function nombreTipo(slug) {
      const c = D.categorias.find((x) => x.slug === slug);
      return c ? c.label : '';
    }

    function docHTML(d, i) {
      const tipo = (d.tipo || 'pdf').toLowerCase();
      const pie = [nombreTipo(d.cat), fechaTexto(d.fecha), d.peso].filter(Boolean).join(' · ');
      return `
        <a class="doc-card" href="${esc(d.url || '#')}" target="_blank" rel="noopener"
           aria-label="${esc(d.nombre)} (${esc(tipo.toUpperCase())}, se abre en una pesta&ntilde;a nueva)"
           style="animation-delay:${i * 40}ms">
          ${hoja(tipo)}
          <span class="doc-nombre">${esc(d.nombre)}</span>
          <span class="doc-meta">${esc(pie)}</span>
          <span class="doc-baja" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                 stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11m0 0 4-4m-4 4-4-4M5 19h14"/></svg>
          </span>
        </a>`;
    }

    function ordena(lista) {
      const modo = ordenDocs ? ordenDocs.value : 'recientes';
      if (modo === 'az') return lista.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      // Mas recientes primero; a igualdad de fecha, por nombre
      return lista.sort((a, b) => {
        const d = fechaClave(b.fecha).localeCompare(fechaClave(a.fecha));
        return d !== 0 ? d : a.nombre.localeCompare(b.nombre, 'es');
      });
    }

    function pintaDocs() {
      const q = buscaDocs ? sinTilde(buscaDocs.value) : '';
      const buscando = q.length > 1;
      const filtrando = tiposActivos.length > 0;

      let lista = filtrando
        ? D.documentos.filter((d) => tiposActivos.indexOf(d.cat) !== -1)
        : D.documentos.slice();
      if (buscando) lista = lista.filter((d) => sinTilde(d.nombre).includes(q));
      ordena(lista);

      /* Sin filtro ni busqueda, los documentos se agrupan por tipo: una
         lista corrida de cuarenta hojas no se recorre, y asi el propio
         tablero hace de indice. En cuanto hay filtro o busqueda manda
         el resultado, que ya viene acotado. */
      const agrupar = !filtrando && !buscando && lista.length > 0;
      docsGrid.classList.toggle('docs-grid', !agrupar);
      docsGrid.classList.toggle('docs-grupos', agrupar);

      if (!lista.length) {
        docsGrid.innerHTML = '<p class="grid-empty">No hay documentos con ese nombre.</p>';
      } else if (agrupar) {
        docsGrid.innerHTML = D.categorias.map((c) => {
          const dentro = lista.filter((d) => d.cat === c.slug);
          if (!dentro.length) return '';
          return `
            <section class="docs-grupo">
              <h3 class="docs-grupo-t">${esc(c.label)}</h3>
              <div class="docs-grid">${dentro.map(docHTML).join('')}</div>
            </section>`;
        }).join('');
      } else {
        docsGrid.innerHTML = lista.map(docHTML).join('');
      }

      if (cuentaDocs) {
        cuentaDocs.textContent = lista.length
          ? lista.length + (lista.length === 1 ? ' documento' : ' documentos')
          : 'Sin resultados';
      }
      observarNuevos(docsGrid);
    }

    if (cajaDocs) {
      const cuantos = (slug) => D.documentos.filter((d) => d.cat === slug).length;
      cajaDocs.innerHTML = `
        <details class="filtros-caja" open>
          <summary class="filtros-t">Tipo de documento<span class="filtros-n" hidden></span></summary>
          <ul class="filtros-lista">
            ${D.categorias.map((c) => `
              <li>
                <label class="filtro">
                  <input type="checkbox" value="${esc(c.slug)}">
                  <span class="filtro-txt">${esc(c.label)}</span>
                  <span class="filtro-n">${cuantos(c.slug)}</span>
                </label>
              </li>`).join('')}
          </ul>
          <button class="filtros-limpia" type="button" hidden>Quitar filtros</button>
        </details>`;

      function marcaDocs() {
        const casillas = $$('input[type="checkbox"]', cajaDocs);
        tiposActivos = casillas.filter((i) => i.checked).map((i) => i.value);
        casillas.forEach((i) => i.closest('.filtro').classList.toggle('is-on', i.checked));
        const limpia = $('.filtros-limpia', cajaDocs);
        if (limpia) limpia.hidden = tiposActivos.length === 0;
        const n = $('.filtros-n', cajaDocs);
        if (n) { n.hidden = tiposActivos.length === 0; n.textContent = tiposActivos.length; }
        pintaDocs();
      }

      cajaDocs.addEventListener('change', (e) => {
        if (e.target.matches('input[type="checkbox"]')) marcaDocs();
      });
      cajaDocs.addEventListener('click', (e) => {
        if (!e.target.closest('.filtros-limpia')) return;
        $$('input[type="checkbox"]', cajaDocs).forEach((i) => { i.checked = false; });
        marcaDocs();
      });

      const caja = $('.filtros-caja', cajaDocs);
      if (caja && window.matchMedia('(max-width:900px)').matches) caja.open = false;
    }

    if (buscaDocs) buscaDocs.addEventListener('input', pintaDocs);
    if (ordenDocs) ordenDocs.addEventListener('change', pintaDocs);

    /* Cuando se actualizo el portal: la fecha del documento mas nuevo,
       para que no haya que acordarse de cambiarla a mano. */
    const cajaAct = $('#docsActualizado');
    if (cajaAct) {
      const masNueva = D.actualizado ||
        D.documentos.map((d) => d.fecha).sort((a, b) => fechaClave(b).localeCompare(fechaClave(a)))[0];
      /* "marzo de 2026", no "marzo 2026": en la tarjeta es un rotulo y
         aqui es una frase. */
      if (masNueva) {
        const t = fechaTexto(masNueva).toLowerCase();
        cajaAct.textContent = 'Actualizado en ' + (/^[a-zá-ú]+ \d{4}$/.test(t) ? t.replace(' ', ' de ') : t);
      }
    }

    const cajaAyuda = $('#docsAyuda');
    if (cajaAyuda && D.ayuda) {
      cajaAyuda.hidden = false;
      cajaAyuda.innerHTML = `
        <h3 class="docs-ayuda-t">${esc(D.ayuda.titulo || '')}</h3>
        <p class="docs-ayuda-p">${esc(D.ayuda.texto || '')}</p>
        <a class="btn btn-pill btn-primary" href="${esc(D.ayuda.url || '#')}" target="_blank" rel="noopener">
          ${esc(D.ayuda.cta || 'Escríbenos')}
          <svg class="ico-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7m0 0H9m8 0v8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </a>`;
    }

    pintaDocs();
  }

  /* ============================================================
     4e. ¿POR QUE SISE? — la pagina de presentacion entera
     ============================================================
     Seis piezas que solo existen aqui. Cada una comprueba su propio
     gancho en el DOM, asi que el bloque no estorba en el resto de la
     web aunque main.js sea el mismo para todas las paginas. */

  /* Iconos de los valores: viven en icons.js como valor-<clave> (Phosphor
     duotono, como el resto de iconos de contenido). La clave sale del
     campo icono de VALORES en data.js. */
  const nosIco = (k) => ico('valor-' + k)
    ? `<span class="nos-ico" aria-hidden="true">${ico('valor-' + k)}</span>`
    : '';

  /* ---------- Banner: las fotos se relevan ----------
     Las capas se crean aqui para no repetir tres divs identicos en el
     marcado. Con una sola foto no se monta ningun reloj. */
  const nosHero = $('#nosHero');
  if (nosHero && typeof NOSOTROS_FOTOS !== 'undefined' && NOSOTROS_FOTOS.length) {
    const capas = NOSOTROS_FOTOS.map((url, i) => {
      const d = document.createElement('div');
      d.className = 'nos-hero-capa' + (i === 0 ? ' is-activa' : '');
      d.setAttribute('aria-hidden', 'true');
      /* Solo la primera entra en la carga inicial; las demas esperan a
         que la pagina este pintada para no competir con ella. */
      if (i === 0) d.style.backgroundImage = `url('${NOSOTROS_FOTOS[0]}')`;
      else setTimeout(() => { d.style.backgroundImage = `url('${url}')`; }, 1200);
      nosHero.insertBefore(d, nosHero.firstChild);
      return d;
    });

    if (capas.length > 1 && !reduceMotion) {
      let n = 0;
      setInterval(() => {
        capas[n].classList.remove('is-activa');
        n = (n + 1) % capas.length;
        capas[n].classList.add('is-activa');
      }, 6000);
    }
  }

  /* ---------- Linea de tiempo ----------
     La linea roja crece con el scroll: marca por donde vas y da algo
     que seguir mientras se lee. El calculo es un porcentaje simple
     entre el primer hito y el ultimo, medido contra la mitad de la
     pantalla. */
  const tlLista = $('#tlLista');
  if (tlLista && typeof HITOS !== 'undefined') {
    /* El orden importa: foto, eje y texto. Es el mismo de arriba
       abajo en movil y de izquierda a derecha en escritorio, asi que
       la maqueta no tiene que reordenar nada. */
    tlLista.innerHTML = HITOS.map((h, i) => `
        <li class="tl-hito reveal" style="transition-delay:${i * 90}ms">
          ${h.foto ? `<figure class="tl-foto">
            <img src="${esc(h.foto)}" alt="${esc(h.titulo)}" loading="lazy">
          </figure>` : '<span class="tl-foto tl-foto--vacia" aria-hidden="true"></span>'}
          <span class="tl-eje" aria-hidden="true"><span class="tl-punto"></span></span>
          <div class="tl-caja">
            <span class="tl-rotulo">${esc(h.rotulo)}</span>
            <h3 class="tl-t">${esc(h.titulo)}</h3>
            <p class="tl-p">${esc(h.texto)}</p>
          </div>
        </li>`).join('');

    observarNuevos(tlLista);
    revelarNuevos(tlLista);

  }

  /* ---------- Valores: uno cada vez ----------
     Mismo trato que los Pilares del inicio: pasan solos, se paran si
     alguien los esta leyendo -raton encima o foco dentro- y se puede
     saltar a cualquiera con el raton o con las flechas. */
  const valEscena = $('#valEscena');
  if (valEscena && typeof VALORES_ORG !== 'undefined' && VALORES_ORG.length) {
    const V = VALORES_ORG;
    const PASO = 7000;

    valEscena.innerHTML = `
      <div class="val-lista" role="tablist" aria-label="Valores organizacionales">
        ${V.map((v, i) => `
          <button class="val-tab${i === 0 ? ' is-activa' : ''}" type="button" role="tab"
                  id="valTab${i}" aria-controls="valPanel${i}"
                  aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-i="${i}">
            <span class="val-n">${String(i + 1).padStart(2, '0')}</span>
            <span class="val-nombre">${esc(v.nombre)}</span>
            <span class="val-linea" aria-hidden="true"><span></span></span>
          </button>`).join('')}
      </div>
      <div class="val-panel">
        ${V.map((v, i) => `
          <div class="val-slide${i === 0 ? ' is-activa' : ''}" id="valPanel${i}"
               role="tabpanel" aria-labelledby="valTab${i}"${i === 0 ? '' : ' hidden'}>
            ${nosIco(v.icono)}
            <h3 class="val-t">${esc(v.nombre)}</h3>
            <p class="val-p">${esc(v.texto)}</p>
          </div>`).join('')}
      </div>`;

    const tabs   = $$('.val-tab', valEscena);
    const slides = $$('.val-slide', valEscena);
    const estado = { visible: false, raton: false, teclado: false };
    let actual = 0, reloj = null;

    function evalua() {
      const corre = estado.visible && !estado.raton && !estado.teclado && !reduceMotion;
      valEscena.classList.toggle('is-pausada', !corre);
      clearTimeout(reloj); reloj = null;
      if (corre) reloj = setTimeout(() => muestra(actual + 1), PASO);
    }

    function muestra(i) {
      actual = (i + V.length) % V.length;
      tabs.forEach((t, n) => {
        const on = n === actual;
        t.classList.toggle('is-activa', on);
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        if (on) {   // relanzar la linea de progreso desde cero
          const barra = $('.val-linea > span', t);
          if (barra) { barra.style.animation = 'none'; void barra.offsetWidth; barra.style.animation = ''; }
        }
      });
      slides.forEach((sl, n) => {
        sl.classList.toggle('is-activa', n === actual);
        sl.hidden = n !== actual;
      });
      evalua();
    }

    valEscena.addEventListener('click', (e) => {
      const t = e.target.closest('.val-tab');
      if (t) muestra(Number(t.dataset.i));
    });
    /* Flechas entre pestañas, que es lo que espera un role="tablist" */
    valEscena.addEventListener('keydown', (e) => {
      if (!e.target.closest('.val-tab')) return;
      const d = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1
              : e.key === 'ArrowUp'   || e.key === 'ArrowLeft'  ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      muestra(actual + d);
      tabs[actual].focus();
    });
    valEscena.addEventListener('mouseenter', () => { estado.raton = true; evalua(); });
    valEscena.addEventListener('mouseleave', () => { estado.raton = false; evalua(); });
    valEscena.addEventListener('focusin',  () => { estado.teclado = true; evalua(); });
    valEscena.addEventListener('focusout', () => { estado.teclado = false; evalua(); });

    new IntersectionObserver((en) => {
      estado.visible = en[0].isIntersecting;
      evalua();
    }, { threshold: 0.25 }).observe(valEscena);
  }

  /* ---------- Video institucional ----------
     La portada se pide a YouTube para no guardar una copia que se
     quede vieja si cambian el video. */
  const nosVideo = $('#nosVideo');
  if (nosVideo && typeof VIDEO_INSTITUCIONAL !== 'undefined') {
    nosVideo.dataset.yt = VIDEO_INSTITUCIONAL;
    nosVideo.style.backgroundImage =
      `url('https://i.ytimg.com/vi/${encodeURIComponent(VIDEO_INSTITUCIONAL)}/maxresdefault.jpg')`;
  }

  /* ---------- Plana directiva ----------
     Si la foto no carga -o no existe todavia- se queda el monograma de
     debajo, que ya esta pintado: por eso la imagen se quita en el
     onerror en vez de dibujar el monograma cuando falla. Asi no hay
     salto de maquetacion.

     La primera ficha va a doble ancho: el organigrama tiene una
     cabeza y la rejilla tiene que notarlo. */
  const equipoGrid = $('#equipoGrid');

  if (equipoGrid && typeof DIRECTIVOS !== 'undefined') {
    /* Iniciales: primera letra del nombre y del apellido, saltandose
       los tratamientos (Lic., Ing., Dra., Chef.). */
    function iniciales(nombre) {
      const palabras = String(nombre).split(/\s+/)
        .filter((w) => w.length > 1 && !/\.$/.test(w));
      if (!palabras.length) return '·';
      const a = palabras[0][0];
      const b = palabras.length > 1 ? palabras[1][0] : '';
      return (a + b).toUpperCase();
    }

    equipoGrid.innerHTML = DIRECTIVOS.map((d, i) => `
      <article class="eq-card${i === 0 ? ' eq-card--jefe' : ''}"
               style="animation-delay:${i * 60}ms">
        <span class="eq-foto">
          <span class="eq-mono" aria-hidden="true">${esc(iniciales(d.nombre))}</span>
          ${d.foto ? `<img src="${esc(d.foto)}" alt="${esc(d.nombre)}" loading="lazy"
                 onerror="this.remove()">` : ''}
        </span>
        <span class="eq-txt">
          <h3 class="eq-nombre">${esc(d.nombre)}</h3>
          <p class="eq-cargo">${esc(d.cargo)}</p>
        </span>
      </article>`).join('');

    observarNuevos(equipoGrid);
  }

  /* ============================================================
     4b. PILARES — baraja de fichas
     ============================================================
     Las tres fichas se quedan pegadas en el mismo sitio, asi que la
     que entra tapa del todo a la anterior. Para que la de debajo no
     desaparezca sin mas, se le da un --p de 0 a 1 con lo que lleva
     tapado: el CSS la encoge, la sube y le apaga el contenido, y el
     canto que asoma se lee como una carta de la baraja.

     Se mide aqui y no con animation-timeline porque el sujeto es un
     elemento pegajoso: su posicion ya la esta tocando el propio
     sticky, y las lineas de tiempo de vista no son fiables sobre el. */
  const pilStack = $('.pil-stack');

  if (pilStack && !reduceMotion) {
    const fichas = $$('.pil-ficha', pilStack);

    if (fichas.length > 1) {
      let pedido = false;

      function pintaBaraja() {
        pedido = false;

        /* Cuanto ha subido cada ficha sobre el pie de la anterior:
           0 mientras esta debajo del todo, 1 cuando la cubre entera. */
        const paso = [];
        for (let i = 0; i < fichas.length - 1; i++) {
          const yo = fichas[i].getBoundingClientRect();
          const siguiente = fichas[i + 1].getBoundingClientRect();
          const p = (yo.bottom - siguiente.top) / (yo.height || 1);
          paso[i] = Math.min(1, Math.max(0, p));
        }

        /* La profundidad de cada ficha es la SUMA de las que le han
           caido encima, no solo la de al lado. Sin acumular, las dos de
           atras se iban al mismo sitio y asomaba un solo canto en vez
           de dos: no habia baraja, habia dos cartas pegadas. */
        for (let i = 0; i < fichas.length; i++) {
          let d = 0;
          for (let j = i; j < paso.length; j++) d += paso[j];
          fichas[i].style.setProperty('--d', d.toFixed(3));
          fichas[i].style.setProperty('--p', Math.min(1, d).toFixed(3));
        }
      }

      addEventListener('scroll', () => {
        if (pedido) return;
        pedido = true;
        requestAnimationFrame(pintaBaraja);
      }, { passive: true });
      addEventListener('resize', pintaBaraja);
      pintaBaraja();
    }
  }

  /* ============================================================
     4c. CATALOGO DE CURSOS — portada y carrito
     ============================================================
     El carrito no cobra: guarda lo que le interesa al visitante en su
     propio navegador y al final arma un mensaje de WhatsApp con la
     lista. Asi el catalogo se comporta como una tienda sin necesitar
     pasarela de pago ni cuentas de usuario. */
  const tiendaHero = $('#tiendaHero');
  if (tiendaHero && typeof TIENDA_CURSOS !== 'undefined') {
    const t = TIENDA_CURSOS;
    fondoDato(tiendaHero, t, 'img', true);
    tiendaHero.innerHTML = `
      <div class="tienda-txt">
        <h1 class="tienda-titulo">${esc(t.titulo)} <em>${esc(t.destacado)}</em></h1>
        <p class="tienda-sub">${esc(t.texto)}</p>
        <div class="tienda-btns">
          <a class="btn btn-pill btn-primary" href="#oferta">${esc(t.cta)}</a>
          <a class="btn btn-pill btn-ghost" href="${esc(t.urlCta2)}" target="_blank" rel="noopener">${esc(t.cta2)}</a>
        </div>
      </div>`;
  }

  const carrito = $('#carrito');
  if (carrito && typeof TIENDA_CURSOS !== 'undefined') {
    const cfg = TIENDA_CURSOS.carrito || {};
    const LLAVE = 'sise-cursos';
    const abre = $('#carritoAbre');
    const cierra = $('#carritoCerrar');
    const lista = $('#carritoLista');
    const pie = $('#carritoPie');
    const marca = $('#carritoN');

    /* El navegador puede tener el almacenamiento bloqueado (modo
       privado, ajustes): si falla, el carrito sigue funcionando en
       memoria durante la visita. */
    let sel = [];
    try { sel = JSON.parse(localStorage.getItem(LLAVE) || '[]'); } catch (e) { sel = []; }
    if (!Array.isArray(sel)) sel = [];

    function guarda() {
      try { localStorage.setItem(LLAVE, JSON.stringify(sel)); } catch (e) { /* sin guardar */ }
    }

    function pinta() {
      marca.textContent = sel.length;
      marca.hidden = sel.length === 0;
      abre.classList.toggle('tiene', sel.length > 0);
      $$('.curso-add').forEach((b) => {
        const dentro = sel.indexOf(b.dataset.curso) !== -1;
        b.classList.toggle('is-puesto', dentro);
        b.setAttribute('aria-pressed', String(dentro));
      });
      lista.innerHTML = sel.length
        ? sel.map((n) => `
            <div class="carrito-it">
              <span>${esc(n)}</span>
              <button class="carrito-quita" type="button" data-quita="${esc(n)}" aria-label="Quitar ${esc(n)}">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
              </button>
            </div>`).join('')
        : `<p class="carrito-vacio">${esc(cfg.vacio || '')}</p>`;
      pie.innerHTML = sel.length
        ? `<a class="btn btn-pill btn-primary carrito-cta" href="${esc(cfg.url || '#')}" target="_blank" rel="noopener">${esc(cfg.cta || 'Enviar')}</a>`
        : '';
    }

    /* Aviso breve: confirma la accion sin robar el foco */
    const cajaAviso = $('#aviso');
    let relojAviso = null;
    function avisa(txt) {
      if (!cajaAviso) return;
      cajaAviso.textContent = txt;
      cajaAviso.classList.add('is-on');
      clearTimeout(relojAviso);
      relojAviso = setTimeout(() => cajaAviso.classList.remove('is-on'), 2200);
    }

    function setCarrito(open) {
      carrito.classList.toggle('is-open', open);
      carrito.setAttribute('aria-hidden', String(!open));
      abre.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
      if (open) cierra.focus();
    }

    document.addEventListener('click', (e) => {
      const add = e.target.closest('.curso-add');
      if (add) {
        const n = add.dataset.curso;
        const i = sel.indexOf(n);
        if (i === -1) sel.push(n); else sel.splice(i, 1);
        guarda(); pinta();
        avisa(i === -1 ? 'A\u00f1adido a tu selecci\u00f3n' : 'Quitado de tu selecci\u00f3n');
        return;
      }
      const compra = e.target.closest('[data-comprar]');
      if (compra) {
        const n = compra.dataset.comprar;
        if (sel.indexOf(n) === -1) { sel.push(n); guarda(); pinta(); }
        setCarrito(true);
        return;
      }
      const quita = e.target.closest('[data-quita]');
      if (quita) {
        sel = sel.filter((n) => n !== quita.dataset.quita);
        guarda(); pinta();
      }
    });

    abre.addEventListener('click', () => setCarrito(true));
    cierra.addEventListener('click', () => setCarrito(false));
    carrito.addEventListener('click', (e) => { if (e.target === carrito) setCarrito(false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && carrito.classList.contains('is-open')) setCarrito(false);
    });

    /* La grilla se repinta al cambiar de area: hay que volver a marcar
       los botones de lo ya apartado. */
    window.__pintaCarrito = pinta;
    pinta();
  }

  /* ============================================================
     5. CONTADORES ANIMADOS
     ============================================================ */
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

  function runCounter(el) {
    const to  = parseFloat(el.dataset.to) || 0;
    const dur = parseInt(el.dataset.dur, 10) || 1600;
    const sep = el.dataset.sep === '1';
    // El diseño usa punto como separador de miles (150.000).
    // toLocaleString('es-PE') devolvería coma, así que se fuerza el punto.
    const fmt = (n) => sep ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : String(n);

    if (reduceMotion) { el.textContent = fmt(to); return; }

    const t0 = performance.now();
    function frame(now) {
      const p = Math.min((now - t0) / dur, 1);
      el.textContent = fmt(Math.round(to * easeOutCubic(p)));
      if (p < 1) { requestAnimationFrame(frame); }
      else {
        // Pequeno rebote al terminar el conteo
        const box = el.closest('.stat-num') || el;
        box.classList.remove('is-pop');
        void box.offsetWidth;
        box.classList.add('is-pop');
      }
    }
    requestAnimationFrame(frame);
  }

  const statsIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      $$('.counter', en.target).forEach(runCounter);
      statsIO.unobserve(en.target);
    });
  }, { threshold: 0.35 });

  /* La tira de cifras esta en el home y en "Por que SISE", asi que el
     enganche es la clase y no un id: con el id solo contaba la primera
     y en la segunda pagina los numeros se quedaban en cero. */
  $$('.pil-cifras').forEach((el) => statsIO.observe(el));
  /* ============================================================
     5b. "POR QUE ESTUDIARLA": UN MOTIVO CADA VEZ
     ============================================================
     Cuatro tarjetas a la vez se leian como un muro. Ahora el personaje
     dice uno y las flechas pasan al siguiente. */
  const whyEscena = $('#whyEscena');
  const whyNav    = $('#whyNav');

  if (whyEscena && whyNav) {
    const motivos = $$('.why-slide', whyEscena);

    if (motivos.length > 1) {
      // Las mismas flechas del carril de laboratorios, clase incluida
      const flecha = (dir, etiqueta, d) =>
        `<button class="labs-flecha" type="button" data-dir="${dir}" aria-label="${etiqueta}">
           <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none"
                stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
                stroke-linejoin="round"/></svg>
         </button>`;
      whyNav.innerHTML =
        '<span class="why-cuenta" aria-hidden="true"></span>' +
        flecha(-1, 'Motivo anterior', 'M15 5l-7 7 7 7') +
        flecha(1,  'Motivo siguiente', 'M9 5l7 7-7 7');
      const botones = $$('.labs-flecha', whyNav);
      const marcador = $('.why-cuenta', whyNav);

      let actual = 0, aLaVista = false;

      /* El contador de un motivo arranca cuando ese motivo se ve, no al
         cargar: si no, los tres escondidos se contaban solos y al llegar
         a ellos ya estaban en su cifra final. */
      function cuenta(i) {
        if (!aLaVista) return;
        $$('.counter', motivos[i]).forEach((c) => {
          if (c.dataset.contado) return;
          c.dataset.contado = '1';
          runCounter(c);
        });
      }

      /* El mazo da la vuelta: llegar a la ultima y seguir devuelve a la
         primera. Con las fichas apiladas, apagar la flecha en el extremo
         daria a entender que el mazo se acaba, cuando lo que se ve es
         justo lo contrario. */
      function muestra(i) {
        actual = (i + motivos.length) % motivos.length;
        motivos.forEach((m, k) => {
          const d = (k - actual + motivos.length) % motivos.length;
          m.style.setProperty('--d', d);
          m.classList.toggle('is-activa', d === 0);
          if (d > 2) m.setAttribute('data-fuera', '');
          else m.removeAttribute('data-fuera');
          m.setAttribute('aria-hidden', d === 0 ? 'false' : 'true');
        });
        if (marcador) marcador.textContent = (actual + 1) + ' / ' + motivos.length;
        cuenta(actual);
      }

      // Tocar una ficha de atras la trae al frente
      motivos.forEach((m, k) => {
        m.addEventListener('click', () => { if (k !== actual) muestra(k); });
      });

      botones.forEach((b) => b.addEventListener('click', () => {
        muestra(actual + Number(b.dataset.dir));
      }));

      muestra(0);

      const whyIO = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          aLaVista = true;
          cuenta(actual);
          whyIO.unobserve(en.target);
        });
      }, { threshold: 0.35 });
      whyIO.observe(whyEscena);
    }
  }

    /* ============================================================
     6. ¿POR QUÉ ELEGIR SISE? — panel con carril horizontal
     ============================================================
     El video y las tarjetas de los laboratorios van en una fila. En
     escritorio el panel se queda fijo y el scroll la desplaza (lo hace
     el CSS); aqui solo se pinta, se mide cuanto tiene que viajar y se
     abre cada laboratorio en la ventana compartida (7d). */
  const pqSeccion = $('#porque');
  const pqCarril  = $('#pqCarril');
  const PQ = (typeof PORQUE_SLIDES !== 'undefined') ? PORQUE_SLIDES
           : (typeof PORQUE_IMGS !== 'undefined') ? PORQUE_IMGS : [];

  if (pqSeccion && pqCarril) {
    // "Aulas equipadas" no va en el carril: solo laboratorios
    const slides = PQ.map((s) => (typeof s === 'string' ? { img: s } : s))
                     .filter((s) => s.enPorque !== false);
    const videoView = $('#pqVideoView');
    const pqCaja = $('#pqCaja');
    const pqPin  = $('.pq-pin', pqSeccion);
    const dos = (n) => String(n).padStart(2, '0');

    /* --- Video: portada propia, sin autoplay --- */
    const idYT    = videoView.dataset.yt;
    const poster  = $('#pqPoster', videoView);
    const btnPlay = $('#pqPlay', videoView);
    if (poster) {
      poster.style.backgroundImage =
        `url('https://i.ytimg.com/vi/${idYT}/maxresdefault.jpg'),` +
        `url('https://i.ytimg.com/vi/${idYT}/hqdefault.jpg')`;
    }

    let ytCargado = false;
    function cargaYT() {
      if (ytCargado) return; ytCargado = true;
      const f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + idYT +
        '?autoplay=1&playsinline=1&rel=0&modestbranding=1&controls=1&enablejsapi=1';
      f.allow = 'autoplay; encrypted-media; picture-in-picture';
      f.setAttribute('allowfullscreen', '');
      f.title = 'Video SISE';
      videoView.insertBefore(f, videoView.firstChild);
      if (poster) poster.remove();
      if (btnPlay) btnPlay.remove();
    }
    // Abrir un laboratorio pausa el video si estaba sonando
    function pausaYT() {
      const f = ytCargado && videoView.querySelector('iframe');
      if (f && f.contentWindow) f.contentWindow.postMessage(
        JSON.stringify({ event: 'command', func: 'pauseVideo', args: '' }), '*');
    }
    if (btnPlay) btnPlay.addEventListener('click', cargaYT);

    /* --- Tarjetas --- */
    pqCarril.insertAdjacentHTML('beforeend', slides.map((s, i) => `
      <button class="pq-lab" type="button" data-i="${i}"
              aria-label="Ver ${esc(s.titulo || 'laboratorio')} en grande">
        <span class="pq-lab-foto" ${attrFondo(s.imgMovil || s.img, false)}></span>
        <span class="pq-texto">
          <span class="pq-nombre">${esc(s.titulo || '')}</span>
          ${s.texto ? `<span class="pq-desc">${esc(s.texto)}</span>` : ''}
        </span>
      </button>`).join(''));
    observarNuevos(pqCarril);

    /* --- Cuanto tiene que viajar la fila ---
       Es el ancho de la fila menos el hueco visible. De ese numero
       salen el alto del recorrido y el final de la animacion. Se
       recalcula si cambia el tamano: en escritorio las tarjetas se
       miden por el alto de pantalla. */
    pqSeccion.classList.add('is-carril');
    const fijo = () => getComputedStyle(pqPin).position === 'sticky';
    function mideViaje() {
      const cs = getComputedStyle(pqCaja);
      const visible = pqCaja.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const viaje = Math.max(0, Math.round(pqCarril.offsetWidth - visible));
      pqSeccion.style.setProperty('--pq-dist', viaje + 'px');
      return viaje;
    }
    mideViaje();
    if ('ResizeObserver' in window) new ResizeObserver(mideViaje).observe(pqCarril);
    window.addEventListener('resize', mideViaje, { passive: true });

    /* Deslizamiento con el dedo (movil): la barra de la guia y el fondo
       siguen a la fila. Cuanto se ve de la fila y cuanto se ha
       recorrido van en dos variables que usa el CSS. */
    const pqPanel = $('.pq-panel', pqSeccion);
    let pqTick = false;
    function sigueFila() {
      pqTick = false;
      const total = pqCaja.scrollWidth, visto = pqCaja.clientWidth;
      const rango = Math.max(1, total - visto);
      pqPanel.style.setProperty('--pq-vista', Math.min(1, visto / total).toFixed(3));
      pqPanel.style.setProperty('--pq-prog', Math.min(1, pqCaja.scrollLeft / rango).toFixed(3));
      if (pqCaja.scrollLeft > 8) pqPanel.classList.add('is-movida');
    }
    pqCaja.addEventListener('scroll', () => {
      if (!pqTick) { pqTick = true; requestAnimationFrame(sigueFila); }
    }, { passive: true });
    sigueFila();
    window.addEventListener('resize', sigueFila, { passive: true });

    /* Con teclado, una tarjeta que aun no ha llegado estaria fuera de la
       ventana: se baja la pagina lo justo para traerla. */
    pqCarril.addEventListener('focusin', (e) => {
      const t = e.target.closest('.pq-lab, .pq-video, .pq-play');
      if (!t || !fijo()) return;
      const tarjeta = t.closest('.pq-lab, .pq-video');
      const cs = getComputedStyle(pqCaja);
      const visible = pqCaja.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const viaje = mideViaje();
      const hace = Math.min(viaje, Math.max(0, tarjeta.offsetLeft + tarjeta.offsetWidth - visible));
      // el tramo fijo empieza donde empieza el recorrido, no la seccion
      const inicio = $('.pq-recorrido', pqSeccion).getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: inicio + hace, behavior: 'instant' });
    });

    /* --- Laboratorio en grande, en la ventana compartida ---
       vModal, vCaja, vCerrar y vDesde se declaran en 7d: aqui solo se
       usan al pulsar, cuando ya existen. */
    const flechaNav = (dir, etiqueta, d) =>
      `<button class="labs-flecha" type="button" data-dir="${dir}" aria-label="${etiqueta}">
         <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none"
              stroke="currentColor" stroke-width="2.2" stroke-linecap="round"
              stroke-linejoin="round"/></svg>
       </button>`;
    let actual = 0;

    function pintaEspacio(i) {
      actual = (i + slides.length) % slides.length;
      const s = slides[actual];
      const foto = $('.vm-foto', vCaja);
      foto.src = s.img;
      foto.alt = s.titulo || '';
      $('.pq-now-name', vCaja).textContent = s.titulo || '';
      $('.pq-now-count', vCaja).textContent = dos(actual + 1) + ' / ' + dos(slides.length);
      $('.pq-now-desc', vCaja).textContent = s.texto || '';
      vModal.setAttribute('aria-label', s.titulo || 'Laboratorio SISE');
    }

    function abreEspacio(i, desde) {
      if (!vModal || !vCaja) return;
      pausaYT();
      vDesde = desde;
      vCaja.classList.remove('vm-caja--ancha');
      vCaja.classList.add('vm-caja--foto');
      vCaja.innerHTML = `
        <img class="vm-foto" alt="" decoding="async">
        <div class="vm-pie">
          <div class="vm-pie-txt">
            <p class="pq-now"><span class="pq-now-name"></span><span class="pq-now-count"></span></p>
            <p class="pq-now-desc"></p>
          </div>
          <div class="vm-pie-acc">
            <a class="btn btn-pill pq-cta" href="#contacto">Agenda tu visita
              <svg class="ico-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7m0 0H9m8 0v8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </a>
            <div class="vm-nav">
              ${flechaNav(-1, 'Laboratorio anterior', 'M15 5l-7 7 7 7')}
              ${flechaNav(1, 'Laboratorio siguiente', 'M9 5l7 7-7 7')}
            </div>
          </div>
        </div>`;
      $$('.vm-nav .labs-flecha', vCaja).forEach((b) => b.addEventListener('click', () => {
        pintaEspacio(actual + Number(b.dataset.dir));
      }));
      // El boton lleva al pie de pagina: la ventana tiene que irse
      $('.pq-cta', vCaja).addEventListener('click', cierraVideo);
      pintaEspacio(i);
      vModal.hidden = false;
      document.body.style.overflow = 'hidden';
      vCerrar.focus();
    }

    pqCarril.addEventListener('click', (e) => {
      const b = e.target.closest('.pq-lab');
      if (b) abreEspacio(parseInt(b.dataset.i, 10), b);
    });

    // Con un laboratorio abierto, las flechas del teclado pasan de foto
    document.addEventListener('keydown', (e) => {
      if (!vModal || vModal.hidden || !vCaja.classList.contains('vm-caja--foto')) return;
      if (e.key === 'ArrowRight') pintaEspacio(actual + 1);
      if (e.key === 'ArrowLeft')  pintaEspacio(actual - 1);
    });
  }

  /* ============================================================
     7. SEDES — clic cambia la foto de fondo
     ============================================================ */
  const sedeChips = $('#sedeChips');
  const sedeInfo  = $('#sedeInfo');
  const sedeMapa  = $('#sedeMapa');

  if (sedeChips && sedeInfo && sedeMapa && typeof SEDES !== 'undefined' && SEDES.length) {
    const contacto = (typeof SEDE_CONTACTO !== 'undefined') ? SEDE_CONTACTO : {};

    const consulta = (s) => 'SISE ' + s.nombre + ', ' + s.dir + ', Lima, Peru';
    /* El mapa incrustado no necesita clave de API: es el buscador de
       Maps en modo embed. Si una sede trae "mapa" propio, manda ese. */
    const mapsEmbed = (s) => s.mapa ||
      ('https://www.google.com/maps?q=' + encodeURIComponent(consulta(s)) + '&z=16&hl=es&output=embed');

    sedeChips.innerHTML = SEDES.map((s, i) =>
      `<button class="chip" type="button" role="tab" aria-selected="false"
               aria-controls="sedeInfo" data-sede="${i}">${esc(s.nombre)}</button>`).join('');
    const chips = $$('[data-sede]', sedeChips);

    /* En movil las 12 pastillas ocupan media pantalla, asi que ahi se
       usa un desplegable nativo: abre el selector del propio sistema,
       que es lo comodo con el pulgar. Los dos conviven en el DOM y el
       CSS ensena uno u otro; pintaSede mantiene sincronizados ambos. */
    /* Se declara aqui arriba a proposito: montaSedeSelect() se llama
       unas lineas mas abajo pero antes de su propio bloque, y con la
       declaracion alli dentro la asignacion caia en la zona muerta del
       let ("Cannot access before initialization"). */
    let sincroSedeBtn = null;

    const sedeSelect = $('#sedeSelect');
    if (sedeSelect) {
      const zonas = (typeof ZONAS_SEDE !== 'undefined') ? ZONAS_SEDE : [];
      const porZona = zonas.filter((z) => SEDES.some((s) => s.zona === z));
      const sueltas = SEDES.filter((s) => porZona.indexOf(s.zona) === -1);

      sedeSelect.innerHTML =
        porZona.map((z) => `
          <optgroup label="${esc(z)}">
            ${SEDES.map((s, i) => s.zona === z
              ? `<option value="${i}">Sede ${esc(s.nombre)}</option>` : '').join('')}
          </optgroup>`).join('') +
        sueltas.map((s) => `<option value="${SEDES.indexOf(s)}">Sede ${esc(s.nombre)}</option>`).join('');

      sedeSelect.addEventListener('change', () => pintaSede(parseInt(sedeSelect.value, 10)));
      montaSedeSelect();
    }

    /* ---- Desplegable de sede a medida ----
       Mismo componente que los campos del formulario. El <select> se
       queda debajo guardando el valor; el CSS lo esconde solo cuando
       este ya esta montado. */
    function montaSedeSelect() {
      const caja = sedeSelect.closest('.sede-caja');
      if (!caja || caja.querySelector('.sede-btn')) return;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sede-btn';
      btn.setAttribute('role', 'combobox');
      btn.setAttribute('aria-haspopup', 'listbox');
      btn.setAttribute('aria-expanded', 'false');
      btn.innerHTML = '<span class="sel-val"></span>';

      const rotulo = $('.sede-q');
      if (rotulo) {
        rotulo.id = rotulo.id || 'sedeQ';
        btn.setAttribute('aria-labelledby', rotulo.id);
      }

      const lista = document.createElement('div');
      lista.className = 'sel-list sede-list';
      lista.id = 'sedeLista';
      lista.setAttribute('role', 'listbox');
      btn.setAttribute('aria-controls', lista.id);

      /* La lista conserva los grupos por zona del <select>: con doce
         sedes seguidas cuesta encontrar la propia. */
      const pinto = (o, i) =>
        `<div class="sel-opt" role="option" id="sede-o${i}" data-val="${esc(o.value)}"
              aria-selected="false">${esc(o.textContent)}</div>`;
      let n = 0, html = '';
      Array.from(sedeSelect.children).forEach((hijo) => {
        if (hijo.tagName === 'OPTGROUP') {
          html += `<p class="sel-group">${esc(hijo.label)}</p>`;
          Array.from(hijo.children).forEach((o) => { html += pinto(o, n++); });
        } else {
          html += pinto(hijo, n++);
        }
      });
      lista.innerHTML = html;

      caja.append(btn, lista);
      caja.classList.add('is-custom');
      sedeSelect.setAttribute('tabindex', '-1');
      sedeSelect.setAttribute('aria-hidden', 'true');

      const items = $$('.sel-opt', lista);
      let abierto = false, marcado = -1;

      function pinta() {
        const v = sedeSelect.value;
        const elegido = items.find((it) => it.dataset.val === v);
        btn.querySelector('.sel-val').textContent = elegido ? elegido.textContent : '';
        items.forEach((it) => it.setAttribute('aria-selected', String(it === elegido)));
      }
      sincroSedeBtn = pinta;

      function marca(i) {
        if (!items.length) return;
        marcado = Math.max(0, Math.min(i, items.length - 1));
        items.forEach((it, k) => it.classList.toggle('is-on', k === marcado));
        btn.setAttribute('aria-activedescendant', items[marcado].id);
        items[marcado].scrollIntoView({ block: 'nearest' });
      }

      function abre() {
        if (abierto) return;
        abierto = true;
        caja.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
        marca(Math.max(0, items.findIndex((it) => it.dataset.val === sedeSelect.value)));
      }

      function cierra(devolverFoco) {
        if (!abierto) return;
        abierto = false;
        caja.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
        btn.removeAttribute('aria-activedescendant');
        if (devolverFoco) btn.focus();
      }

      function elige(i) {
        if (!items[i]) return;
        sedeSelect.value = items[i].dataset.val;
        pintaSede(parseInt(items[i].dataset.val, 10));
        cierra(true);
      }

      btn.addEventListener('click', () => (abierto ? cierra(false) : abre()));
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (!abierto) return abre();
          marca(marcado + (e.key === 'ArrowDown' ? 1 : -1));
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          abierto ? elige(marcado) : abre();
        } else if (e.key === 'Escape') {
          /* Con la lista abierta, Esc solo cierra la lista: si sigue
             subiendo, el del documento cerraba tambien el emergente
             entero (para entonces la lista ya no constaba como abierta). */
          if (abierto) e.stopPropagation();
          cierra(true);
        } else if (e.key === 'Home' || e.key === 'End') {
          if (abierto) { e.preventDefault(); marca(e.key === 'Home' ? 0 : items.length - 1); }
        } else if (e.key.length === 1) {
          // Busqueda por la primera letra, como en el <select> nativo
          const t = e.key.toLowerCase();
          const desde = marcado + 1;
          const orden = items.slice(desde).concat(items.slice(0, desde));
          const hit = orden.find((it) =>
            it.textContent.trim().toLowerCase().replace(/^sede /, '').startsWith(t));
          if (hit) { if (!abierto) abre(); marca(items.indexOf(hit)); }
        }
      });

      /* mousedown y no click: el click llega despues del blur del boton
         y para entonces la lista ya se habria cerrado. */
      lista.addEventListener('mousedown', (e) => {
        const it = e.target.closest('.sel-opt');
        if (it) { e.preventDefault(); elige(items.indexOf(it)); }
      });
      lista.addEventListener('mousemove', (e) => {
        const it = e.target.closest('.sel-opt');
        if (it) marca(items.indexOf(it));
      });
      document.addEventListener('click', (e) => {
        if (!e.target.closest('.sede-caja')) cierra(false);
      });

      pinta();
    }

    let mapaListo = false;   // el iframe solo se crea cuando hace falta

    function pintaSede(i) {
      const s = SEDES[i];
      if (!s) return;

      chips.forEach((c, k) => {
        const on = k === i;
        c.classList.toggle('is-active', on);
        c.setAttribute('aria-selected', String(on));
      });
      if (sedeSelect) sedeSelect.value = String(i);
      if (sincroSedeBtn) sincroSedeBtn();

      const hor = s.horario || contacto.horario || [];

      sedeInfo.innerHTML = `
        <div class="sede-foto${s.img ? '' : ' sede-foto-vacia'}" ${s.img ? attrFondo(imgDe(s), false) : ''}></div>
        <div class="sede-datos">
          <h3 class="sede-nombre">Sede ${esc(s.nombre)}</h3>
          <p class="sede-dato">
            <span class="sede-dato-ico" aria-hidden="true">${ico('pin')}</span>
            <span>${esc(s.dir)}</span>
          </p>
          ${hor.length ? `
          <div class="sede-dato">
            <span class="sede-dato-ico" aria-hidden="true">${ico('calendario')}</span>
            <span>
              <b>Horario de atenci&oacute;n:</b>
              ${hor.map((h) => `<span class="sede-hora">${esc(h)}</span>`).join('')}
            </span>
          </div>` : ''}
        </div>`;
      observarNuevos(sedeInfo);

      if (mapaListo) {
        sedeMapa.querySelector('iframe').src = mapsEmbed(s);
      } else {
        sedeMapa.dataset.src = mapsEmbed(s);
      }
    }

    /* El mapa pesa y son 12: no se carga ninguno hasta que la seccion
       esta a punto de verse. Con el barrido por scroll y no con un
       IntersectionObserver, por lo mismo que el resto de la pagina:
       tambien cubre el caso de llegar aqui de un salto de ancla. */
    function cargaMapa() {
      if (mapaListo) return;
      const r = sedeMapa.getBoundingClientRect();
      if (r.top > window.innerHeight * 1.2) return;
      mapaListo = true;
      const f = document.createElement('iframe');
      f.src = sedeMapa.dataset.src;
      f.title = 'Mapa de la sede';
      f.loading = 'lazy';
      f.referrerPolicy = 'no-referrer-when-downgrade';
      f.setAttribute('allowfullscreen', '');
      sedeMapa.appendChild(f);
      window.removeEventListener('scroll', cargaMapa);
    }
    window.addEventListener('scroll', cargaMapa, { passive: true });
    window.addEventListener('resize', cargaMapa, { passive: true });
    window.addEventListener('load', cargaMapa);

    sedeChips.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-sede]');
      if (btn) pintaSede(parseInt(btn.dataset.sede, 10));
    });
    // Flechas para moverse entre sedes con el teclado
    sedeChips.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const actual = chips.findIndex((c) => c.classList.contains('is-active'));
      const paso = e.key === 'ArrowRight' ? 1 : -1;
      const sig = (actual + paso + chips.length) % chips.length;
      e.preventDefault();
      pintaSede(sig);
      chips[sig].focus();
    });

    // Sede por defecto: por nombre, o el indice si aun es un numero
    let inicial = 0;
    if (typeof SEDE_INICIAL !== 'undefined') {
      inicial = (typeof SEDE_INICIAL === 'string')
        ? SEDES.findIndex((s) => s.nombre === SEDE_INICIAL)
        : SEDE_INICIAL;
    }
    if (inicial < 0 || inicial >= SEDES.length) inicial = 0;
    pintaSede(inicial);
    cargaMapa();
  }

  /* ============================================================
     7b. PAGINA DE CARRERA — acordeon de malla + video egresado
     ============================================================ */
  /* Un ano abierto cada vez: con varios desplegados a la vez la seccion
     crecia hasta tres pantallas y se perdia la comparacion entre anos,
     que es para lo que uno mira una malla. */
  $$('.malla-toggle').forEach((btn, _, todos) => {
    btn.addEventListener('click', () => {
      const y = btn.closest('.malla-year');
      const open = !y.classList.contains('is-open');
      todos.forEach((otro) => {
        const suyo = otro.closest('.malla-year');
        suyo.classList.remove('is-open');
        otro.setAttribute('aria-expanded', 'false');
      });
      y.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
    });
  });

  /* ---- Pestanas genericas ----
     Cualquier grupo marcado con data-tabs: cada boton enseña el panel
     que dice su aria-controls y esconde los demas. Se lleva tambien el
     foco por teclado -flechas- porque un tablist sin eso obliga a
     tabular por todas las pestanas una a una. */
  $$('[data-tabs]').forEach((grupo) => {
    const botones = $$('[role="tab"]', grupo);
    if (botones.length < 2) return;

    function activa(btn, mueveFoco) {
      botones.forEach((o) => {
        const on = o === btn;
        o.classList.toggle('is-active', on);
        o.setAttribute('aria-selected', String(on));
        o.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(o.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      if (mueveFoco) btn.focus();
    }

    botones.forEach((b, i) => {
      b.addEventListener('click', () => activa(b, false));
      b.addEventListener('keydown', (e) => {
        const salto = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!salto) return;
        e.preventDefault();
        activa(botones[(i + salto + botones.length) % botones.length], true);
      });
    });
  });

  /* Conmutador de modalidad de la ficha: cambia el dato rápido y deja
     el valor listo en el formulario, que vive en la columna pegajosa. */
  const carModos = $('.car-modos');
  if (carModos) {
    const opciones = $$('.mod-opt', carModos);
    opciones.forEach((opt) => {
      opt.addEventListener('click', () => {
        opciones.forEach((o) => {
          o.classList.remove('is-on');
          o.setAttribute('aria-checked', 'false');
        });
        opt.classList.add('is-on');
        opt.setAttribute('aria-checked', 'true');

        const modo = opt.querySelector('span').textContent.trim();
        const oculto = $('#f-modalidad');
        // setAttribute además de .value: así el form.reset() posterior al
        // envío no devuelve la modalidad a la que venía en el HTML.
        if (oculto) { oculto.value = modo; oculto.setAttribute('value', modo); }
        const dato = $('[data-fact="modalidad"]');
        if (dato) dato.textContent = modo;
        muestraModo(modo);
      });
    });
  }

  /* En virtual no hay laboratorios ni sede a la que ir: esas dos
     secciones se ocultan (la regla esta en el CSS, .modo-virtual) y
     vuelven al pasar a semipresencial. El enlace "Sedes" del pie
     apuntaba a la seccion de esta misma pagina; en virtual se queda sin
     destino, asi que se manda a la del inicio. */
  function muestraModo(modo) {
    const virtual = modo.toLowerCase() === 'virtual';
    document.body.classList.toggle('modo-virtual', virtual);
    $$('a[href="#sedes"], a[data-sedes-pie]').forEach((a) => {
      a.dataset.sedesPie = '1';
      a.setAttribute('href', virtual ? 'index.html#sedes' : '#sedes');
    });
  }

  /* Puntos del slider de "Que aprenderas" (solo se ven en movil, el CSS
     los esconde en pantallas anchas). Siguen al desplazamiento del
     carril y, al pulsarlos, llevan a su tarjeta. */
  const aprGrid = $('.apr-grid');
  if (aprGrid) {
    const tarjetas = $$('.apr', aprGrid);
    const puntos = document.createElement('div');
    puntos.className = 'apr-puntos';
    puntos.innerHTML = tarjetas.map((t, i) =>
      `<button class="apr-punto${i ? '' : ' is-on'}" type="button" aria-label="Ir al área ${i + 1} de ${tarjetas.length}"></button>`).join('');
    aprGrid.after(puntos);
    const botonesPunto = $$('.apr-punto', puntos);
    const paso = () => tarjetas.length > 1
      ? tarjetas[1].offsetLeft - tarjetas[0].offsetLeft : 1;
    let marco = 0;
    aprGrid.addEventListener('scroll', () => {
      cancelAnimationFrame(marco);
      marco = requestAnimationFrame(() => {
        /* La ultima no llega a imantarse al borde (no hay carril detras),
           asi que al fondo del todo se marca ella sin calcular. */
        const alFinal = aprGrid.scrollLeft >= aprGrid.scrollWidth - aprGrid.clientWidth - 2;
        const i = alFinal ? tarjetas.length - 1
          : Math.min(tarjetas.length - 1, Math.max(0, Math.round(aprGrid.scrollLeft / paso())));
        botonesPunto.forEach((b, j) => b.classList.toggle('is-on', j === i));
      });
    }, { passive: true });
    botonesPunto.forEach((b, i) => b.addEventListener('click', () => {
      aprGrid.scrollTo({ left: i * paso(), behavior: reduceMotion ? 'auto' : 'smooth' });
    }));
  }

  /* Ficha v2: menu de secciones. Marca la ultima seccion cuyo inicio ya
     paso el tercio superior de la pantalla, y en movil (donde el menu es
     un carril que se desliza) trae a la vista el enlace marcado. Las
     secciones ocultas (laboratorios y sedes en virtual) no cuentan. */
  const subnav = $('.car-subnav');
  if (subnav) {
    const enlaces = $$('a', subnav);
    const destinos = enlaces.map((a) => $(a.getAttribute('href')));
    const carrilNav = $('ul', subnav);
    let marcado = -1, cuadro = 0;
    const marca = () => {
      const corte = window.innerHeight * 0.35;
      let activo = 0;
      destinos.forEach((sec, i) => {
        if (sec && sec.offsetParent !== null && sec.getBoundingClientRect().top <= corte) activo = i;
      });
      if (activo === marcado) return;
      marcado = activo;
      enlaces.forEach((a, i) => {
        a.classList.toggle('is-on', i === activo);
        if (i === activo) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
      const on = enlaces[activo];
      if (carrilNav.scrollWidth > carrilNav.clientWidth) {
        carrilNav.scrollTo({ left: on.offsetLeft - 16, behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    };
    window.addEventListener('scroll', () => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(marca);
    }, { passive: true });
    marca();
  }

  /* Ficha v2: el mapa de sedes solo al pedirlo */
  const verMapa = $('#verMapa');
  if (verMapa) {
    verMapa.addEventListener('click', () => {
      const sec = verMapa.closest('.sedes');
      const on = !sec.classList.contains('ver-mapa');
      sec.classList.toggle('ver-mapa', on);
      verMapa.setAttribute('aria-expanded', String(on));
      verMapa.textContent = on ? 'Ocultar mapa' : 'Ver mapa';
    });
  }

  /* Empleabilidad: la ruta en rueda. Al verse da una vuelta sola (5 s por
     paso) y se para al volver al 01: en bucle distraia de leer los
     textos. Pasar por encima muestra un paso sin cortar la vuelta; tocar,
     usar las flechas (movil) o llegar con el teclado la deja quieta. Gira en sentido contrario al
     reloj: los pasos 1-4 quedan a la izquierda. */
  const rueda = $('.emp-rueda');
  if (rueda) {
    const segs = $$('.emp-rueda-seg', rueda);
    const pasos = $$('.emp-rueda-paso', rueda);
    const numero = $('.emp-rueda-centro-n', rueda);
    const N = pasos.length, DUR = 5000;
    // En movil el cambio automatico ocultaba la descripcion que se estaba leyendo.
    let actual = 0, auto = !reduceMotion && !matchMedia('(max-width:900px)').matches, inicio = 0, visible = false, encima = false;

    const ir = (i) => {
      actual = (i + N) % N;
      [segs, pasos].forEach((grupo) => grupo.forEach((el, k) => el.classList.toggle('is-on', k === actual)));
      numero.textContent = String(actual + 1).padStart(2, '0');
      pasos.forEach((paso, k) => {
        if (k === actual) paso.setAttribute('aria-current', 'step');
        else paso.removeAttribute('aria-current');
      });
      inicio = performance.now();
    };
    const parar = () => { auto = false; };

    [segs, pasos].forEach((grupo) => grupo.forEach((el, k) => {
      el.addEventListener('mouseenter', () => ir(k));
      el.addEventListener('click', () => { parar(); ir(k); });
    }));
    pasos.forEach((li, k) => {
      li.addEventListener('focusin', () => { if (actual !== k || auto) { parar(); ir(k); } });
      li.addEventListener('keydown', (e) => {
        const dir = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (dir) { e.preventDefault(); pasos[(k + dir + N) % N].focus(); }
        if (e.target === li && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault(); parar(); ir(k);
        }
      });
    });
    $$('.emp-rueda-nav button', rueda).forEach((b) => b.addEventListener('click', () => {
      parar(); ir(actual + Number(b.dataset.dir));
    }));
    rueda.addEventListener('mouseenter', () => { encima = true; });
    rueda.addEventListener('mouseleave', () => { encima = false; inicio = performance.now(); });

    if (!reduceMotion) rueda.classList.add('js');
    ir(0);
    new IntersectionObserver((es) => {
      visible = es[0].isIntersecting;
      if (visible && !rueda.classList.contains('is-dentro')) {
        rueda.classList.add('is-dentro');
        // Tras la entrada escalonada los cambios de paso ya no esperan
        setTimeout(() => rueda.classList.add('is-listo'), 1100);
      }
      if (visible) inicio = performance.now() + 600;
    }, { threshold: 0.35 }).observe(rueda);

    const latido = (ahora) => {
      if (!auto) return;
      if (visible && !encima && ahora - inicio >= DUR) {
        if (actual === N - 1) { ir(0); parar(); return; }
        ir(actual + 1);
      }
      requestAnimationFrame(latido);
    };
    if (auto) requestAnimationFrame(latido);
  }

  /* Empleabilidad: los controles del carril complementan el gesto tactil.
     Se mide el desplazamiento real para que tambien sigan al dedo y al
     teclado; el ultimo extremo cuenta aunque la tarjeta no pueda alinearse. */
  $$('[data-emp-carril]').forEach((nav) => {
    const rail = document.getElementById(nav.dataset.empCarril);
    if (!rail) return;
    const tarjetas = Array.from(rail.children);
    const botones = $$('button', nav);
    const estado = $('.emp-carril-pos', nav);
    const paso = () => tarjetas.length > 1 ? tarjetas[1].offsetLeft - tarjetas[0].offsetLeft : 1;
    let cuadro = 0;
    const marca = () => {
      const final = Math.max(0, rail.scrollWidth - rail.clientWidth);
      const ultima = final > 2 && rail.scrollLeft >= final - 2;
      const actual = ultima ? tarjetas.length : Math.min(tarjetas.length, Math.round(rail.scrollLeft / paso()) + 1);
      botones[0].disabled = rail.scrollLeft <= 2;
      botones[1].disabled = rail.scrollLeft >= final - 2;
      const texto = `${actual} de ${tarjetas.length}`;
      if (estado.textContent !== texto) estado.textContent = texto;
    };
    const mover = (dir) => rail.scrollBy({left: paso() * dir, behavior: reduceMotion ? 'auto' : 'smooth'});
    botones.forEach((boton) => boton.addEventListener('click', () => mover(Number(boton.dataset.dir))));
    rail.addEventListener('keydown', (e) => {
      if (e.target !== rail || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault(); mover(e.key === 'ArrowRight' ? 1 : -1);
    });
    rail.addEventListener('scroll', () => {
      cancelAnimationFrame(cuadro); cuadro = requestAnimationFrame(marca);
    }, {passive: true});
    nav.hidden = false;
    new ResizeObserver(marca).observe(rail);
    requestAnimationFrame(marca);
  });

  /* Empleabilidad: ventanas de empresas y de certificado. Son <dialog>
     nativos (Escape y foco los resuelve el navegador). En la maqueta no
     envian nada: validan y muestran la confirmacion. */
  $$('[data-emp-dialogo]').forEach((btn) => btn.addEventListener('click', () => {
    const dlg = document.getElementById(btn.dataset.empDialogo);
    if (!dlg || typeof dlg.showModal !== 'function') return;
    const form = $('form', dlg);
    form.reset();
    $('.emp-dlg-paso', dlg).hidden = false;
    $('.emp-dlg-ok', dlg).hidden = true;
    $('.emp-dlg-error', dlg).hidden = true;
    const motivo = $('[name="motivo"]', dlg);
    if (motivo && motivo.tagName === 'SELECT' && btn.dataset.motivo) motivo.value = btn.dataset.motivo;
    if (motivo) motivo.dispatchEvent(new Event('change'));
    dlg.showModal();
  }));
  $$('.emp-dlg').forEach((dlg) => {
    const form = $('form', dlg);
    // Campos que solo aplican a una opcion (los de la vacante)
    const motivo = $('select[name="motivo"]', dlg);
    if (motivo) motivo.addEventListener('change', () => {
      $$('[data-solo]', dlg).forEach((c) => { c.hidden = c.dataset.solo !== motivo.value; });
    });
    $$('[data-emp-cerrar]', dlg).forEach((b) => b.addEventListener('click', () => dlg.close()));
    // Clic en el fondo (fuera de la caja) cierra
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const campos = $$('[required]', form).filter((c) => !c.closest('[hidden]'));
      const malos = campos.filter((c) => !c.checkValidity());
      campos.forEach((c) => c.classList.toggle('is-error', malos.includes(c)));
      $('.emp-dlg-error', dlg).hidden = !malos.length;
      if (malos.length) { malos[0].focus(); return; }
      $('.emp-dlg-paso', dlg).hidden = true;
      $('.emp-dlg-ok', dlg).hidden = false;
      $('.emp-dlg-ok .btn', dlg).focus();
    });
  });

  /* Todos los videos con portada de la ficha: el de la carrera y el del
     testimonio comparten marcado y reproductor. */
  $$('.egr-video').forEach((caja) => {
    const play = $('.egr-play', caja);
    if (play) play.addEventListener('click', () => abreVideo(caja));
  });
  /* "Conoce la carrera en 1 minuto" del banner: el mismo reproductor,
     con el id del video en el propio boton. */
  $$('.car-hero-video').forEach((b) => b.addEventListener('click', () => abreVideo(b)));

  /* Adelanto en la portada (data-previo): al pasar el raton, el video
     corre sin sonido dentro de la tarjeta.

     El iframe no se pide hasta que el raton lleva medio segundo encima,
     para no cargar YouTube -que son varios cientos de kilobytes- cada
     vez que alguien pasa de largo, y se quita al salir, para no dejar
     un reproductor corriendo de fondo. Va sin sucesos de raton, asi que
     el clic sigue siendo de la tarjeta y abre el video grande con
     sonido; y solo entra donde hay raton de verdad, que en un movil no
     hay forma de pasar por encima y no se le va a gastar el dato. */
  const RATON = window.matchMedia('(hover:hover) and (pointer:fine)');
  const QUIETO = window.matchMedia('(prefers-reduced-motion:reduce)');

  $$('.egr-video[data-previo]').forEach((caja) => {
    const id = caja.dataset.yt;
    if (!id) return;
    let reloj = null;
    let espera = null;
    let marco = null;

    /* El reproductor avisa de su estado por postMessage, pero solo
       despues de que le pidamos escucha. Se descubre asi porque el
       adelanto no debe verse hasta que el video corre: si el navegador
       no deja arrancar sin permiso, lo que asomaria es el armazon de
       YouTube -titulo, boton y "Mas videos"- encima de la portada. */
    function oye(e) {
      if (!marco || !e.data || e.source !== marco.contentWindow) return;
      let d = e.data;
      if (typeof d === 'string') { try { d = JSON.parse(d); } catch (_) { return; } }
      if (d.event === 'onReady') return;
      const estado = d.info && typeof d.info === 'object' ? d.info.playerState : null;
      if (estado === 1) {            // 1 = reproduciendo
        clearTimeout(espera);
        caja.classList.add('is-previo');
      }
    }

    function pon() {
      if (marco) return;
      marco = document.createElement('iframe');
      marco.className = 'egr-previo';
      marco.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) +
                  '?autoplay=1&mute=1&controls=0&rel=0&playsinline=1' +
                  '&modestbranding=1&disablekb=1&loop=1&playlist=' + encodeURIComponent(id) +
                  '&enablejsapi=1&origin=' + encodeURIComponent(location.origin);
      marco.title = '';
      marco.tabIndex = -1;
      marco.setAttribute('aria-hidden', 'true');
      marco.allow = 'autoplay; encrypted-media';
      marco.addEventListener('load', () => {
        if (!marco || !marco.contentWindow) return;
        marco.contentWindow.postMessage(
          '{"event":"listening","id":1,"channel":"widget"}', '*');
      });
      window.addEventListener('message', oye);
      caja.appendChild(marco);
      // Si en tres segundos no ha arrancado, no va a arrancar: fuera
      espera = setTimeout(() => { if (!caja.classList.contains('is-previo')) quita(); }, 3000);
    }

    function quita() {
      clearTimeout(reloj);
      clearTimeout(espera);
      reloj = null;
      espera = null;
      caja.classList.remove('is-previo');
      window.removeEventListener('message', oye);
      if (marco) { marco.remove(); marco = null; }
    }

    caja.addEventListener('mouseenter', () => {
      if (!RATON.matches || QUIETO.matches) return;
      reloj = setTimeout(pon, 500);
    });
    caja.addEventListener('mouseleave', quita);
    // al abrir el video grande, el adelanto sobra
    caja.addEventListener('click', quita);
  });

  /* ============================================================
     7c. CONVENIOS - dos columnas verticales
     ============================================================
     Los logos se reparten en dos columnas que corren en sentidos
     opuestos. Cada columna lleva su lista DOS veces y el CSS la
     desplaza justo la mitad: al terminar, la segunda copia esta donde
     arranco la primera y el ciclo no tiene costura. Para que esa mitad
     sea exacta, la separacion entre tarjetas va con margin y no con
     gap: el gap de una rejilla no se reparte igual entre las dos
     copias y el bucle daria un salto. */
  const convA = $('#convTrackA');
  const convB = $('#convTrackB');

  if (convA && convB && typeof CONVENIOS !== 'undefined' && CONVENIOS.length) {
    /* Se pinta primero el nombre y solo se cambia por el logo cuando la
       imagen ha cargado de verdad. Al reves (imagen y si falla, texto)
       el navegador enseña un instante el icono de imagen rota. */
    function itemConvenio(c) {
      const item = document.createElement('div');
      item.className = 'conv-item';

      const txt = document.createElement('span');
      txt.className = 'conv-word';
      txt.textContent = c.nombre;
      item.appendChild(txt);

      const img = new Image();
      img.alt = c.nombre;
      img.decoding = 'async';
      img.addEventListener('load', () => txt.replaceWith(img));
      img.src = c.img;

      return item;
    }

    const mitad = Math.ceil(CONVENIOS.length / 2);
    const grupos = [CONVENIOS.slice(0, mitad), CONVENIOS.slice(mitad)];

    [convA, convB].forEach((track, i) => {
      const lista = grupos[i];
      if (!lista.length) return;
      // Dos pasadas: la segunda solo decora, no se lee dos veces
      lista.forEach((c) => track.appendChild(itemConvenio(c)));
      const copia = document.createElement('div');
      copia.style.display = 'contents';
      copia.setAttribute('aria-hidden', 'true');
      lista.forEach((c) => copia.appendChild(itemConvenio(c)));
      track.appendChild(copia);
      // Mismo ritmo por tarjeta en las dos columnas, tengan las que tengan
      track.style.animationDuration = (lista.length * 5.2) + 's';
    });
  }

  /* Rejilla de convenios de la ficha de carrera: misma fuente de datos.
     Se arma por DOM y no con innerHTML para poder colgar el mismo
     respaldo de 'si el logo no carga, queda el nombre' sin meter un
     onerror en linea con el texto interpolado dentro. */
  const convGrid = $('#convGrid');
  if (convGrid && typeof CONVENIOS !== 'undefined') {
    convGrid.innerHTML = '';

    function cajaConvenio(c) {
      const caja = document.createElement('div');
      caja.className = 'conv-logo';
      caja.textContent = c.nombre;
      const img = new Image();
      img.alt = c.nombre;
      img.addEventListener('load', () => { caja.textContent = ''; caja.appendChild(img); });
      img.src = c.img;
      return caja;
    }

    CONVENIOS.forEach((c) => convGrid.appendChild(cajaConvenio(c)));
    /* Segunda pasada solo para que el bucle no tenga costura: se oculta
       a los lectores de pantalla para que no lea la lista dos veces. */
    const copia = document.createElement('div');
    copia.style.display = 'contents';
    copia.setAttribute('aria-hidden', 'true');
    CONVENIOS.forEach((c) => copia.appendChild(cajaConvenio(c)));
    convGrid.appendChild(copia);
    // Mismo ritmo por logo, tenga los que tenga la lista
    convGrid.style.animationDuration = (CONVENIOS.length * 2.9) + 's';
  }

  /* ============================================================
     8. EXPERIENCIAS REALES — Shorts de YouTube (carga diferida)
     ============================================================ */
  /* ============================================================
     7d. VISOR DE VIDEO (compartido)
     ============================================================
     Una sola ventana para toda la web. Estaba metida dentro del bloque
     de Experiencias, que solo existe en el inicio, asi que la ficha de
     carrera no podia usarla y tenia su propio incrustado dentro de la
     tarjeta. En movil ese incrustado se quedaba en blanco.

     Abrir en ventana tiene ademas dos ventajas: solo hay un iframe a la
     vez, y el video se ve al tamano que pide en vez de dentro de un
     hueco de tarjeta. */
  const vModal  = $('#videoModal');
  const vCaja   = $('#vmCaja');
  const vCerrar = $('#vmCerrar');
  let vDesde = null;   // a donde devolver el foco al cerrar

  function abreVideo(box) {
    if (!vModal || !vCaja) return;
    vDesde = box;
    const id = box.dataset.yt;
    // 9:16 para los Shorts, 16:9 para lo demas
    vCaja.classList.toggle('vm-caja--ancha', box.dataset.forma === 'ancha');
    vCaja.classList.remove('vm-caja--foto');
    vModal.setAttribute('aria-label', 'Video');
    const f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) +
            '?autoplay=1&rel=0&playsinline=1';
    f.title = 'Testimonio SISE';
    f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    f.allowFullscreen = true;
    vCaja.innerHTML = '';
    vCaja.appendChild(f);
    vModal.hidden = false;
    document.body.style.overflow = 'hidden';
    vCerrar.focus();
  }

  function cierraVideo() {
    if (!vModal || vModal.hidden) return;
    vModal.hidden = true;
    vCaja.innerHTML = '';          // quitar el iframe corta el sonido
    vCaja.classList.remove('vm-caja--foto');
    document.body.style.overflow = '';
    if (vDesde) { vDesde.focus(); vDesde = null; }
  }

  if (vModal) {
    vCerrar.addEventListener('click', cierraVideo);
    // Pulsar el fondo cierra; pulsar el video, no
    vModal.addEventListener('click', (e) => { if (e.target === vModal) cierraVideo(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') cierraVideo();
    });
  }

  const expGrid = $('#expGrid');

  if (expGrid && typeof EXPERIENCIAS !== 'undefined') {
    /* Portada del Short en su proporcion original (1080x1920). Se pide
       "oar2" y no "oardefault": son la misma imagen, pero hay Shorts
       para los que oardefault devuelve un marcador gris de 120x90 en
       vez del fotograma (le pasa a -eFUfCDzb_U). */
    const portada = (t) => imgDe(t, 'poster') ||
      ('https://i.ytimg.com/vi/' + encodeURIComponent(t.ytid) + '/oar2.jpg');

    expGrid.innerHTML = EXPERIENCIAS.map((t) => `
      <article class="exp-card">
        <div class="exp-media" role="button" tabindex="0"
             data-yt="${esc(t.ytid)}"
             aria-label="Reproducir: ${esc(t.titulo || 'testimonio SISE')}"
             ${attrFondo(portada(t), false)}>
          <span class="exp-play">${ico('shorts')}</span>
          ${t.titulo ? `<p class="exp-titulo">${esc(t.titulo)}</p>` : ''}
        </div>
      </article>`).join('');
    observarNuevos(expGrid);

    const playVideo = abreVideo;

    /* Pulsa la tarjeta entera, no solo la miniatura: es lo que el raton
       espera de una tarjeta y ademas da mas superficie en movil. El
       foco de teclado sigue viviendo en .exp-media, que es la que
       anuncia la accion. */
    expGrid.addEventListener('click', (e) => {
      const card = e.target.closest('.exp-card');
      if (card) playVideo($('.exp-media', card));
    });
    expGrid.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const box = e.target.closest('.exp-media');
      if (!box) return;
      e.preventDefault();
      playVideo(box);
    });
  }

  /* ============================================================
     9. NOVEDADES — pestañas Blog / Eventos
     ============================================================ */
  const newsGrid = $('#newsGrid');

  function renderNews(kind) {
    const list = (NOVEDADES && NOVEDADES[kind]) || [];
    newsGrid.innerHTML = list.map((n, i) => `
      <a class="news-card" href="${esc(n.url || '#')}" style="animation-delay:${i * 70}ms">
        <div class="news-media">
          <div class="news-thumb" ${attrFondo(imgDe(n), false)}></div>
          <span class="news-go" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M8 16 16 8m0 0H9.5M16 8v6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </span>
        </div>
        <div class="news-body">
          <h3 class="news-title">${esc(n.titulo)}</h3>
          <p class="news-excerpt">${esc(n.extracto)}</p>
          <span class="news-tag">${esc(n.tag)}</span>
        </div>
      </a>`).join('');
    observarNuevos(newsGrid);
  }

  if (newsGrid && typeof NOVEDADES !== 'undefined') {
    renderNews('blog');
    $$('.chips [data-news]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('.chips [data-news]').forEach((b) => {
          b.classList.remove('is-active');
          b.setAttribute('aria-selected', 'false');
        });
        btn.classList.add('is-active');
        btn.setAttribute('aria-selected', 'true');
        renderNews(btn.dataset.news);
      });
    });
  }

  /* ============================================================
     10. FORMULARIO — opciones dinámicas + validación
     ============================================================ */
  const form = $('#leadForm');

  if (form) {
    /* Marco con muesca: un <fieldset>/<legend> por campo. El navegador
       recorta el borde superior justo donde va la etiqueta, así no hace
       falta taparlo con un parche de color (la tarjeta es translúcida). */
    $$('.field', form).forEach((f) => {
      const label = f.querySelector('label');
      if (!label || f.querySelector('.notch')) return;
      const fs = document.createElement('fieldset');
      fs.className = 'notch';
      fs.setAttribute('aria-hidden', 'true');
      const lg = document.createElement('legend');
      const sp = document.createElement('span');
      sp.innerHTML = label.innerHTML;
      lg.appendChild(sp);
      fs.appendChild(lg);
      f.appendChild(fs);
    });

    /* ---- Desplegables a medida ----
       El <select> nativo no permite dar estilo a su lista de opciones,
       así que se oculta (sigue siendo el que guarda el valor y el que
       valida) y encima se monta un listbox propio. */
    function montarSelect(sel) {
      const field = sel.closest('.field');
      if (!field || field.querySelector('.sel-btn')) return;

      sel.setAttribute('tabindex', '-1');
      sel.setAttribute('aria-hidden', 'true');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sel-btn';
      btn.setAttribute('role', 'combobox');
      btn.setAttribute('aria-haspopup', 'listbox');
      btn.setAttribute('aria-expanded', 'false');
      const lbl = field.querySelector('label');
      if (lbl) btn.setAttribute('aria-labelledby', (lbl.id = lbl.id || sel.id + '-lbl'));
      btn.innerHTML = '<span class="sel-val"></span>';
      sel.insertAdjacentElement('afterend', btn);

      const list = document.createElement('div');
      list.className = 'sel-list';
      list.setAttribute('role', 'listbox');
      list.id = sel.id + '-list';
      btn.setAttribute('aria-controls', list.id);
      field.appendChild(list);

      const opciones = Array.from(sel.options).filter((o) => o.value !== '');
      list.innerHTML = opciones.map((o, i) =>
        `<div class="sel-opt" role="option" id="${sel.id}-o${i}" data-val="${esc(o.value)}" aria-selected="false">${esc(o.textContent)}</div>`
      ).join('');
      const items = Array.from(list.children);

      let abierto = false, marcado = -1;

      function pinta() {
        const v = sel.value;
        btn.querySelector('.sel-val').textContent = v;
        field.classList.toggle('is-filled', !!v);
        items.forEach((it) => it.setAttribute('aria-selected', String(it.dataset.val === v)));
      }

      function marca(i) {
        if (!items.length) return;
        marcado = Math.max(0, Math.min(i, items.length - 1));
        items.forEach((it, k) => it.classList.toggle('is-on', k === marcado));
        btn.setAttribute('aria-activedescendant', items[marcado].id);
        items[marcado].scrollIntoView({ block: 'nearest' });
      }

      function abre() {
        if (abierto) return;
        cerrarTodos();
        abierto = true;
        /* En el emergente la tarjeta recorta lo que sobresale, asi que la
           lista ocupa justo el ancho del formulario: se corre hacia la
           izquierda lo que el campo esta separado del borde del form. */
        const formEl = field.closest('form');
        if (formEl && document.body.classList.contains('form-abierto')) {
          const dx = field.getBoundingClientRect().left - formEl.getBoundingClientRect().left;
          list.style.setProperty('--sel-x', (-dx) + 'px');
          list.style.setProperty('--sel-w', formEl.clientWidth + 'px');
        }
        field.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
        marca(Math.max(0, items.findIndex((it) => it.dataset.val === sel.value)));
      }

      function cierra(devolverFoco) {
        if (!abierto) return;
        abierto = false;
        field.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
        btn.removeAttribute('aria-activedescendant');
        if (devolverFoco) btn.focus();
      }

      function elige(i) {
        if (!items[i]) return;
        sel.value = items[i].dataset.val;
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        pinta();
        cierra(true);
      }

      btn.addEventListener('click', () => (abierto ? cierra(false) : abre()));
      btn.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (!abierto) return abre();
          marca(marcado + (e.key === 'ArrowDown' ? 1 : -1));
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          abierto ? elige(marcado) : abre();
        } else if (e.key === 'Escape') {
          /* Con la lista abierta, Esc solo cierra la lista: si sigue
             subiendo, el del documento cerraba tambien el emergente
             entero (para entonces la lista ya no constaba como abierta). */
          if (abierto) e.stopPropagation();
          cierra(true);
        } else if (e.key === 'Home' || e.key === 'End') {
          if (abierto) { e.preventDefault(); marca(e.key === 'Home' ? 0 : items.length - 1); }
        } else if (e.key.length === 1) {
          // Búsqueda por primera letra
          const t = e.key.toLowerCase();
          const desde = marcado + 1;
          const orden = items.slice(desde).concat(items.slice(0, desde));
          const hit = orden.find((it) => it.textContent.toLowerCase().startsWith(t));
          if (hit) { if (!abierto) abre(); marca(items.indexOf(hit)); }
        }
      });

      list.addEventListener('mousedown', (e) => {
        const it = e.target.closest('.sel-opt');
        if (it) { e.preventDefault(); elige(items.indexOf(it)); }
      });
      list.addEventListener('mousemove', (e) => {
        const it = e.target.closest('.sel-opt');
        if (it) marca(items.indexOf(it));
      });
      btn.addEventListener('blur', () => { if (!field.matches(':hover')) cierra(false); });

      field._cerrarSelect = () => cierra(false);
      /* El conmutador de modalidad cambia el valor por su cuenta y
         necesita que la pastilla se entere. */
      field._pintaSelect = pinta;
      pinta();
    }

    function cerrarTodos() {
      $$('.field.is-open', form).forEach((f) => f._cerrarSelect && f._cerrarSelect());
    }
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.field.is-open')) cerrarTodos();
    });

    // Selector de modalidad (Semipresencial / Virtual)
    const modInput = $('#f-modalidad');
    $$('.mod-opt', form).forEach((opt) => {
      opt.addEventListener('click', () => {
        $$('.mod-opt', form).forEach((o) => {
          o.classList.remove('is-on');
          o.setAttribute('aria-checked', 'false');
        });
        opt.classList.add('is-on');
        opt.setAttribute('aria-checked', 'true');
        if (modInput) modInput.value = opt.dataset.mod;
      });
    });

    const selSede = $('#f-sede');
    if (selSede && typeof SEDES !== 'undefined') {
      SEDES.forEach((s) => {
        const o = document.createElement('option');
        o.textContent = s.nombre;
        selSede.appendChild(o);
      });
      /* "Virtual" se añade aqui, antes de montar el desplegable a
         medida: ese se construye una sola vez con las opciones que
         encuentre, asi que una opcion añadida despues no apareceria
         en la lista. Se oculta mientras la modalidad no sea virtual. */
      const oVirtual = document.createElement('option');
      oVirtual.textContent = 'Virtual';
      selSede.appendChild(oVirtual);
    }

    const selCarrera = $('#f-carrera');
    if (selCarrera && typeof CARRERAS !== 'undefined') {
      CARRERAS.map((c) => c.nombre).sort((a, b) => a.localeCompare(b, 'es')).forEach((n) => {
        const o = document.createElement('option');
        o.textContent = n;
        selCarrera.appendChild(o);
      });
    }

    /* Año de fin de colegio: del próximo año (quien aún está en el
       colegio) hacia atrás. Se arma antes de montar los desplegables,
       que copian las opciones al crearse. */
    const selAnio = $('#f-anio', form);
    if (selAnio) {
      const hasta = new Date().getFullYear() + 1;
      for (let a = hasta; a >= 1970; a--) {
        const o = document.createElement('option');
        o.value = o.textContent = String(a);
        selAnio.appendChild(o);
      }
    }

    $$('.field select', form).forEach(montarSelect);

    // Solo dígitos en DNI y celular
    ['#f-dni', '#f-celular'].forEach((sel) => {
      const el = $(sel);
      if (el) el.addEventListener('input', () => { el.value = el.value.replace(/\D/g, ''); });
    });

    /* ---- Reglas de modalidad ----
       En virtual la sede es siempre Virtual -asi lo espera el CRM- y
       la lista de carreras se queda solo con las que esa modalidad
       ofrece, para no recoger un lead que luego no se puede
       registrar. */
    const sinTilde = (t) => String(t || '').trim().toUpperCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');

    function filtraOpciones(sel, sePuede) {
      if (!sel) return;
      const campo = sel.closest('.field');
      Array.from(sel.options).forEach((o) => {
        if (!o.value) return;
        const ok = sePuede(o.value);
        o.hidden = !ok;
        o.disabled = !ok;
      });
      if (campo) {
        $$('.sel-opt', campo).forEach((it) => {
          it.style.display = sePuede(it.dataset.val) ? '' : 'none';
        });
      }
      if (sel.value && !sePuede(sel.value)) sel.value = '';
    }

    function aplicaModalidad() {
      const virtual = sinTilde(modInput ? modInput.value : '') === 'VIRTUAL';

      // Carreras: solo las que tienen codigo en esa modalidad
      if (selCarrera && window.CRM_SISE) {
        const permitidas = CRM_SISE.carrerasDe(virtual ? 'Virtual' : 'Semipresencial')
          .map(sinTilde);
        filtraOpciones(selCarrera, (v) => permitidas.indexOf(sinTilde(v)) !== -1);
        const campo = selCarrera.closest('.field');
        if (campo && campo._pintaSelect) campo._pintaSelect();
      }

      // Sede: "Virtual" solo existe en virtual, y ahi es la unica
      if (selSede) {
        filtraOpciones(selSede, (v) => (sinTilde(v) === 'VIRTUAL') === virtual);
        if (virtual) selSede.value = 'Virtual';
        const campo = selSede.closest('.field');
        if (campo) {
          campo.classList.toggle('is-fijo', virtual);
          if (campo._pintaSelect) campo._pintaSelect();
        }
      }
    }

    $$('.mod-opt', form).forEach((o) => o.addEventListener('click', aplicaModalidad));
    /* En la ficha de carrera el conmutador vive fuera del formulario */
    $$('.car-modos .mod-opt').forEach((o) => o.addEventListener('click', () => setTimeout(aplicaModalidad, 0)));
    aplicaModalidad();

    /* ---- Panel de estado ----
       El envio pasa dentro de la propia tarjeta: primero la espera y
       despues el agradecimiento. Antes se saltaba a otra pagina, que
       obliga a volver y pierde el sitio donde estaba el visitante. */
    const tarjeta = form.closest('.lead-card') || form.parentElement;
    const panel = document.createElement('div');
    panel.className = 'lead-estado';
    panel.hidden = true;
    panel.setAttribute('role', 'status');
    panel.setAttribute('aria-live', 'polite');
    panel.innerHTML =
      '<div class="lead-estado-in">' +
        '<span class="lead-estado-logo" aria-hidden="true">' + ico('logo') + '</span>' +
        '<span class="lead-spinner" aria-hidden="true"></span>' +
        '<p class="lead-estado-t"></p>' +
        '<p class="lead-estado-p"></p>' +
        '<button class="lead-estado-btn" type="button" hidden></button>' +
      '</div>';
    if (tarjeta) tarjeta.appendChild(panel);

    const cfgCrm = (typeof CRM !== 'undefined') ? CRM : {};
    const panelT = $('.lead-estado-t', panel);
    const panelP = $('.lead-estado-p', panel);
    const panelB = $('.lead-estado-btn', panel);

    let relojGracias = null;

    function ocultaEstado() {
      clearTimeout(relojGracias);
      panel.hidden = true;
      panel.classList.remove('is-cargando');
    }

    function muestraEstado(estado) {
      clearTimeout(relojGracias);
      panel.hidden = false;
      panel.classList.toggle('is-cargando', estado === 'cargando');
      panelB.hidden = estado !== 'error';
      if (estado === 'cargando') {
        panelT.textContent = cfgCrm.cargando || 'Enviando tu solicitud...';
        panelP.textContent = '';
      } else if (estado === 'gracias') {
        const g = cfgCrm.gracias || {};
        panelT.textContent = g.titulo || '¡Gracias por registrarte!';
        panelP.textContent = g.texto || 'Un asistente se pondrá en contacto contigo.';
        /* Se recoge solo: detras el formulario ya quedo limpio, asi que
           quien quiera preguntar por otra carrera lo encuentra listo sin
           tener que recargar la pagina. */
        if (cfgCrm.graciasDura) relojGracias = setTimeout(ocultaEstado, cfgCrm.graciasDura);
      } else {
        const x = cfgCrm.error || {};
        panelT.textContent = x.titulo || 'No pudimos enviar tu solicitud';
        panelP.textContent = x.texto || 'Inténtalo otra vez en un momento.';
        panelB.textContent = x.boton || 'Intentar de nuevo';
      }
    }

    panelB.addEventListener('click', () => {
      ocultaEstado();
      const primero = $('input, select', form);
      if (primero) primero.focus();
    });

    const msg = $('#formMsg');

    // Reglas propias por campo
    function fieldError(el) {
      const v = el.value.trim();
      if (el.type === 'checkbox') return el.checked ? '' : 'Debes aceptar la política de privacidad.';
      if (!v) return 'Completa este campo.';
      if (el.id === 'f-dni' && v.length !== 8) return 'El DNI debe tener 8 dígitos.';
      if (el.id === 'f-celular' && v.length !== 9) return 'El celular debe tener 9 dígitos.';
      if (el.id === 'f-correo' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Revisa tu correo, parece incompleto.';
      return '';
    }

    /* El botón va siempre activo: apagado de salida parecía roto, y el
       que llega al formulario no sabía si el problema era suyo. Al
       enviar se señalan los campos que falten. */

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      let firstBad = null;
      let firstMsg = '';

      $$('input[required], select[required]', form).forEach((el) => {
        const wrap = el.closest('.field') || el.closest('.check');
        const err = fieldError(el);
        if (wrap) wrap.classList.toggle('has-error', !!err);
        if (err && !firstBad) { firstBad = el; firstMsg = err; }
      });

      if (firstBad) {
        msg.textContent = firstMsg;
        msg.className = 'form-msg err';
        firstBad.focus();
        return;
      }

      msg.textContent = '';
      msg.className = 'form-msg';

      if (!window.CRM_SISE) {
        msg.textContent = 'No se pudo cargar el env\u00edo. Recarga la p\u00e1gina, por favor.';
        msg.className = 'form-msg err';
        return;
      }

      muestraEstado('cargando');

      const enviado = await CRM_SISE.enviar({
        modalidad: modInput ? modInput.value : '',
        /* En la ficha de carrera no hay desplegable: la carrera la
           declara el formulario con data-carrera. */
        carrera: (selCarrera && selCarrera.value) || form.dataset.carrera || '',
        sede: selSede ? selSede.value : '',
        nombres: $('#f-nombres', form) ? $('#f-nombres', form).value.trim() : '',
        apellidos: $('#f-apellidos', form) ? $('#f-apellidos', form).value.trim() : '',
        dni: $('#f-dni', form) ? $('#f-dni', form).value.trim() : '',
        celular: $('#f-celular', form) ? $('#f-celular', form).value.trim() : '',
        correo: $('#f-correo', form) ? $('#f-correo', form).value.trim() : '',
        anio: selAnio ? selAnio.value : '',
        comerciales: !!$('input[name="comerciales"]', form) && $('input[name="comerciales"]', form).checked
      });

      if (!enviado.ok) {
        muestraEstado('error');
        return;
      }

      muestraEstado('gracias');
      limpiaFormulario();
    });

    /* Se vacia por detras del panel: si el visitante vuelve a abrirlo
       -por ejemplo desde el flotante- no encuentra sus datos puestos. */
    function limpiaFormulario() {
      form.reset();
      // En la ficha de carrera el conmutador vive fuera del formulario:
      // si no hay ninguno dentro, el valor actual ya es el bueno.
      const modActiva = $('.mod-opt.is-on', form);
      if (modInput && modActiva) modInput.value = modActiva.dataset.mod;
      $$('.field select', form).forEach((sel) => {
        const f = sel.closest('.field');
        f.classList.remove('is-filled');
        f.querySelector('.sel-val').textContent = '';
        $$('.sel-opt', f).forEach((o) => o.setAttribute('aria-selected', 'false'));
      });
      aplicaModalidad();
    }

    ['input', 'change'].forEach((ev) => {
      form.addEventListener(ev, (e) => {
        const wrap = e.target.closest('.field') || e.target.closest('.check');
        if (wrap) wrap.classList.remove('has-error');
      });
    });
  }

  /* ============================================================
     11. ICONOS ANIMADOS (Lottie)
     ============================================================
     El reproductor pesa 46 KB comprimido, así que se carga después
     de que la página esté lista: nunca bloquea el primer pintado.
     Los colores del JSON se ignoran; el CSS los pasa a currentColor
     para que el icono siga al botón (oscuro en reposo, blanco al
     pasar por encima).
     Va en bucle permanente, salvo con reduce-motion activado. */
  const lotties = $$('[data-lottie]');

  if (lotties.length) {
    const arranca = () => {
      if (typeof lottie === 'undefined') return;
      lotties.forEach((cont) => {
        const anim = lottie.loadAnimation({
          container: cont,
          renderer: 'svg',
          loop: true,
          autoplay: !reduceMotion,   // en bucle permanente
          path: cont.dataset.lottie
        });
        cont._anim = anim;

        // Se detiene mientras la pestaña no se ve: no gasta batería de balde
        document.addEventListener('visibilitychange', () => {
          if (reduceMotion) return;
          document.hidden ? anim.pause() : anim.play();
        });
      });
    };

    const cargaLottie = () => {
      if (typeof lottie !== 'undefined') return arranca();
      const sc = document.createElement('script');
      sc.src = 'assets/vendor/lottie_light.min.js';
      sc.onload = arranca;
      document.head.appendChild(sc);
    };

    /* 46 KB para un icono: se piden cuando el navegador esta ocioso, o
       antes si el raton o el teclado llegan al boton. */
    let pedido = false;
    const pideLottie = () => { if (!pedido) { pedido = true; cargaLottie(); } };
    lotties.forEach((c) => {
      const zona = c.closest('a, button') || c;
      zona.addEventListener('pointerenter', pideLottie, { once: true });
      zona.addEventListener('focusin', pideLottie, { once: true });
    });
    const enReposo = () => {
      if ('requestIdleCallback' in window) requestIdleCallback(pideLottie, { timeout: 4000 });
      else setTimeout(pideLottie, 2500);
    };
    if (document.readyState === 'complete') enReposo();
    else window.addEventListener('load', enReposo);
  }

  /* Repinta las rejillas al cruzar el punto de corte (imgMovil) */
  window.__repintarRejillas = () => {
    const chip = $('#areaChips .chip.is-active');
    if (typeof window.__render === 'function') window.__render(chip ? chip.dataset.filter : 'todas');
    const tab = $('.chips [data-news].is-active');
    if (newsGrid && typeof renderNews === 'function') renderNews(tab ? tab.dataset.news : 'blog');
  };

  /* ---------- Popup promocional (PROMO en data.js) ----------
     Abajo a la izquierda: a la derecha ya estan WhatsApp y el registro.
     Segun PROMO se cierra (X), se minimiza a una pestaña, o ambas; lo
     que se cierre o minimice sigue asi el resto de la visita para no
     insistir en cada pagina. */

  // Elige una carrera en el desplegable del formulario como si la
  // pulsara el visitante, para que el desplegable a medida se entere.
  function eligeCarrera(nombre) {
    const opt = $$('#f-carrera-list .sel-opt').find((o) => o.dataset.val === nombre);
    if (opt) opt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    return !!opt;
  }
  // Llegada desde el popup de otra pagina: index.html?carrera=...#form
  const carreraPedida = new URLSearchParams(location.search).get('carrera');
  if (carreraPedida) eligeCarrera(carreraPedida);

  /* activo:false lo apaga sin borrar los datos (ver PROMO en data.js). */
  const promoDatos = (typeof PROMO !== 'undefined' && PROMO && PROMO.activo !== false) ? PROMO : null;
  const promoVence = promoDatos && promoDatos.hasta && new Date(promoDatos.hasta + 'T23:59:59') < new Date();
  // Cerrado en esta visita (solo si se permite cerrar): no vuelve a salir
  const CLAVE_CERRADO = 'sise-promo-cerrado';
  let promoCerrado = false;
  try { promoCerrado = !!(promoDatos && promoDatos.cerrable) && sessionStorage.getItem(CLAVE_CERRADO) === '1'; } catch (e) {}
  if (promoDatos && promoDatos.imagen && !promoVence && !promoCerrado) {
    const p = promoDatos;
    // Sin "minimizable" (o en false) no hay pestaña: solo la X, si es cerrable
    const puedeMin = !!p.minimizable;
    const flecha = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
    const promo = document.createElement('aside');
    promo.className = 'promo' + (p.cerrable ? ' con-cerrar' : '');
    promo.hidden = true;
    promo.setAttribute('aria-label', p.titulo + (p.dato ? ': ' + p.detalle + ' ' + p.dato : ''));
    promo.innerHTML = `
      <div class="promo-tarjeta" id="promoTarjeta">
        <a class="promo-enlace" href="${esc(p.url || 'index.html#form')}">
          <img src="${esc(p.imagen)}" width="720" height="480" alt="${esc(p.alt || p.titulo)}">
        </a>
      </div>
      ${puedeMin ? `<button class="promo-min" type="button" aria-label="Minimizar anuncio" aria-controls="promoTarjeta" aria-expanded="true">
        ${flecha}<path d="M6 12h12"/></svg>
      </button>
      <button class="promo-pestana" type="button" aria-label="Ver anuncio: ${esc(p.titulo)}" aria-controls="promoTarjeta" aria-expanded="false">
        <img class="promo-mini" src="${esc(p.imagen)}" alt="">
        <span class="promo-pt"><b>${esc(p.titulo)}</b>${p.dato ? `<span>${esc(p.detalle || '')} <em>${esc(p.dato)}</em></span>` : ''}</span>
        ${flecha}<path d="M6 15l6-6 6 6"/></svg>
      </button>` : ''}
      ${p.cerrable ? `<button class="promo-cerrar" type="button" aria-label="Cerrar anuncio">
        ${flecha}<path d="M7 7l10 10M17 7L7 17"/></svg>
      </button>` : ''}`;
    document.body.appendChild(promo);

    const btnMin = $('.promo-min', promo);
    const btnAbrir = $('.promo-pestana', promo);
    const enlace = $('.promo-enlace', promo);
    const CLAVE = 'sise-promo-min';

    function minimiza(si, guardar) {
      if (!puedeMin) return;
      promo.classList.toggle('is-min', si);
      btnMin.setAttribute('aria-expanded', String(!si));
      btnAbrir.setAttribute('aria-expanded', String(!si));
      if (guardar) { try { sessionStorage.setItem(CLAVE, si ? '1' : '0'); } catch (e) {} }
    }
    let estaba = false;
    try { estaba = puedeMin && sessionStorage.getItem(CLAVE) === '1'; } catch (e) {}
    minimiza(estaba, false);

    /* Entrada: a los 4,5 s o con el primer scroll, lo que llegue antes.
       Al cargar ya compiten el banner y el formulario. Si en esta visita
       ya se minimizo, la pestaña es pequeña y sale de una vez. */
    let reloj = 0;
    function muestra() {
      if (!promo.hidden) return;
      clearTimeout(reloj);
      window.removeEventListener('scroll', muestra);
      promo.hidden = false;
      // En movil no caben juntos: el flotante del formulario se queda
      // en icono mientras el anuncio esta abierto (ver .con-promo en CSS)
      document.body.classList.add('con-promo');
    }
    if (estaba) muestra();
    else {
      reloj = setTimeout(muestra, 4500);
      window.addEventListener('scroll', muestra, { passive: true, once: true });
    }

    /* En movil, abierto tapa buena parte de la pantalla: al pasar el
       banner se minimiza solo. No se guarda -en la siguiente pagina
       vuelve a salir abierto- y solo ocurre una vez: si la persona lo
       reabre, se respeta. */
    let autoHecho = estaba;
    function autoMinimiza() {
      if (autoHecho || !window.matchMedia('(max-width:640px)').matches) return;
      const banner = $('.hero, .car-hero, .tienda-hero');
      const limite = banner ? banner.getBoundingClientRect().bottom + window.scrollY : window.innerHeight * 0.8;
      if (window.scrollY + window.innerHeight * 0.35 > limite) {
        autoHecho = true;
        minimiza(true, false);
        window.removeEventListener('scroll', autoMinimiza);
      }
    }
    if (puedeMin && !estaba) window.addEventListener('scroll', autoMinimiza, { passive: true });

    if (puedeMin) {
      btnMin.addEventListener('click', () => { autoHecho = true; minimiza(true, true); btnAbrir.focus(); });
      btnAbrir.addEventListener('click', () => { autoHecho = true; minimiza(false, true); enlace.focus(); });
    }

    // Cerrar: lo quita del todo y no vuelve en el resto de la visita
    const btnCerrar = $('.promo-cerrar', promo);
    if (btnCerrar) btnCerrar.addEventListener('click', () => {
      clearTimeout(reloj);
      window.removeEventListener('scroll', muestra);
      window.removeEventListener('scroll', autoMinimiza);
      promo.remove();
      document.body.classList.remove('con-promo');
      try { sessionStorage.setItem(CLAVE_CERRADO, '1'); } catch (e) {}
    });

    // Sin pagina propia: abre el formulario con la carrera elegida. Si la
    // pagina no tiene ese formulario (el de Logistica trae su carrera
    // fija), lleva al del inicio con la carrera en la direccion.
    if (!p.url && p.carrera) {
      enlace.addEventListener('click', (e) => {
        const abrir = $('#abrirForm');
        if (abrir && eligeCarrera(p.carrera)) {
          e.preventDefault();
          abrir.click();
        } else {
          enlace.href = 'index.html?carrera=' + encodeURIComponent(p.carrera) + '#form';
        }
      });
    }
  }

  /* ---------- Año del footer ---------- */
  const y = $('#year');
  if (y) y.textContent = new Date().getFullYear();
})();
