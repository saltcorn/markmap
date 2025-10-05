const { div, script, domReady } = require("@saltcorn/markup/tags");
const { getState, features } = require("@saltcorn/data/db/state");

const verstring = features?.version_plugin_serve_path
  ? "@" + require("./package.json").version
  : "";

const headers = [
  { script: `/plugins/public/markmap${verstring}/js/d3.min.js` },
  {
    script: `/plugins/public/markmap${verstring}/js/markmap-lib.min.js`,
  },
  {
    script: `/plugins/public/markmap${verstring}/js/markmap-view.min.js`,
  },
  {
    script: `/plugins/public/markmap${verstring}/js/markmap-toolbar.min.js`,
  },
  {
    css: `/plugins/public/markmap${verstring}/css/markmap-toolbar.min.css`,
  },
];

const configFields = [
  {
    name: "height",
    label: "Height (px)",
    type: "Integer",
    required: false,
    default: 400,
  },
  {
    name: "initialExpandLevel",
    label: "Initial expand level",
    type: "Integer",
    required: false,
    default: 2,
  },
  {
    name: "fit",
    label: "Auto fit",
    type: "Bool",
    required: false,
    default: true,
  },
  {
    name: "toolbar",
    label: "Show toolbar",
    type: "Bool",
    required: false,
    default: true,
  },
  {
    name: "zoom",
    label: "Enable zoom",
    type: "Bool",
    required: false,
    default: true,
  },
  {
    name: "pan",
    label: "Enable pan",
    type: "Bool",
    required: false,
    default: true,
  },
  {
    name: "d3Scheme", // only usinng d3 Categorical schemes
    label: "D3 color scheme",
    type: "String",
    default: "schemeSet2",
    attributes: {
      options: [
        "schemeCategory10",
        "schemeAccent",
        "schemeDark2",
        "schemeObservable10",
        "schemePaired",
        "schemePastel1",
        "schemePastel2",
        "schemeSet1",
        "schemeSet2",
        "schemeSet3",
        "schemeTableau10",
      ],
    },
  },
];

const Markmap = {
  type: "Markdown",
  isEdit: false,
  blockDisplay: true,
  configFields,
  run: (nm, req, attrs) => {
    const id = `mm_${Math.random().toString(36).slice(2)}`;
    const height = Number(attrs?.height) || 400;
    const initialExpandLevel = Number(attrs?.initialExpandLevel ?? 2);
    const fit = attrs?.fit !== false;
    const showToolbar = !!attrs?.toolbar;
    const mode = getState()?.getLightDarkMode(req?.user);
    const isDark = mode === "dark";
    const zoom = attrs?.zoom !== false;
    const pan = attrs?.pan !== false;

    return div({}, [
      showToolbar
        ? div({
            id: `tb_${id}`,
            style: "margin-bottom:0.5rem;",
            class: isDark ? "markmap-dark" : "",
          })
        : "",
      div({
        id: `c_${id}`,
        style: "width:100%;",
        class: isDark ? "markmap-dark" : "",
      }),
      script(
        domReady(`(function(){
            const md = ${JSON.stringify(nm)};
            const container = document.getElementById('c_${id}');
            if (!container) return;

            const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
            svg.setAttribute('width','100%');
            svg.setAttribute('height','${height}');     
            svg.style.width = '100%';
            svg.style.height = '${height}px';
            container.appendChild(svg);

            const api = window.markmap || {};
            const { Transformer, Markmap, Toolbar } = api;
            if (!Transformer || !Markmap) return;

            const transformer = new Transformer();
            const { root } = transformer.transform(md);

            let d3 = window.d3;

            const initialDark = ${JSON.stringify(isDark)};
            let dark = initialDark;
            const d3SchemeOption = ${JSON.stringify(
              attrs?.d3Scheme || "schemeSet2"
            )};
            const d3Scheme = d3 ? d3[d3SchemeOption] : null;

            const makeColor = () => {
              if (!d3) return undefined;
              const palette = d3Scheme || d3.schemeSet2
              return d3.scaleOrdinal(palette);
            };

            let color = makeColor();

            const mm = Markmap.create(
              svg,
              {
                initialExpandLevel: ${initialExpandLevel},
                zoom: ${JSON.stringify(zoom)},
                pan: ${JSON.stringify(pan)},
                ...(color ? { color } : {})
              },
              root
            );

            ${
              fit
                ? "setTimeout(() => { try { mm.fit(); } catch(e) {} }, 0);"
                : ""
            }

            const applyTheme = (isDark) => {
              const tbc = document.getElementById('tb_${id}');
              const cont = document.getElementById('c_${id}');
              if (cont) cont.classList.toggle('markmap-dark', isDark);
              if (tbc) tbc.classList.toggle('markmap-dark', isDark);
              document.documentElement.classList.toggle('markmap-dark', isDark);
              if (!window.d3) return;
              d3 = window.d3;
              const newColor = makeColor();
              if (newColor) {
                mm.setOptions({ color: newColor });
                ${fit ? "try { mm.fit(); } catch(e) {}" : ""}
              }
            };

            (function ensureInitialTheme(){
              if (window.d3) {
                d3 = window.d3;
                applyTheme(dark);
              } else {
                let tries = 0;
                const t = setInterval(function(){
                  if (window.d3) {
                    clearInterval(t);
                    d3 = window.d3;
                    applyTheme(dark);
                  } else if (++tries > 100) clearInterval(t);
                }, 50);
              }
            })();

            ${
              showToolbar
                ? `
              try {
                const tb = new Toolbar();
                // Override dark toggle to switch markmap palette and classes
                tb.registry.dark.onClick = () => {
                  dark = !dark;
                  applyTheme(dark);
                };
                tb.attach(mm);
                const el = tb.render();
                const tbc = document.getElementById('tb_${id}');
                if (tbc && el) tbc.append(el);
              } catch(e) {
                console.log("Error creating markmap toolbar", e); 
              }
            `
                : ""
            }
          })();`)
      ),
    ]);
  },
};

module.exports = {
  sc_plugin_api_version: 1,
  plugin_name: "markmap",
  headers,
  fieldviews: { Markmap },
};
