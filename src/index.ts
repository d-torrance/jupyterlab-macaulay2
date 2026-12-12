import {
  JupyterFrontEnd,
  JupyterFrontEndPlugin
} from '@jupyterlab/application';
import { IEditorLanguageRegistry } from '@jupyterlab/codemirror';
import { ILatexTypesetter } from '@jupyterlab/rendermime';
import { styleTags, tags } from '@lezer/highlight';
import { macaulay2 as cmMacaulay2 } from 'codemirror-lang-macaulay2';

// VectorGraphics pictures call gfxMouseDown and gfxToggleRotation from inline
// handlers; this is Macaulay2's own script, which defines them on window.
import '../vendor/VectorGraphics.js';

// The TeX macros Macaulay2 hardcodes for KaTeX in its HTML documentation
// (M2/Macaulay2/m2/html.m2), which the documentation the kernel shows uses.
const macros: Record<string, string> = {
  '\\break': '\\\\',
  '\\ZZ': '\\mathbb{Z}',
  '\\NN': '\\mathbb{N}',
  '\\QQ': '\\mathbb{Q}',
  '\\RR': '\\mathbb{R}',
  '\\CC': '\\mathbb{C}',
  '\\PP': '\\mathbb{P}',
  '\\OO': '\\mathcal{O}',
  '\\Hom': '\\operatorname{Hom}',
  '\\End': '\\operatorname{End}',
  '\\Ext': '\\operatorname{Ext}',
  '\\Tor': '\\operatorname{Tor}'
};

// kept out of activate() so that deactivate() can stop it again
let observer: MutationObserver | null = null;

const plugin: JupyterFrontEndPlugin<void> = {
  id: 'jupyterlab-macaulay2:plugin',
  autoStart: true,
  description:
    'Syntax highlighting, documentation formatting, and interactive VectorGraphics for Macaulay2 in JupyterLab',
  requires: [IEditorLanguageRegistry],
  optional: [ILatexTypesetter],
  activate: async (
    app: JupyterFrontEnd,
    registry: IEditorLanguageRegistry,
    typesetter: ILatexTypesetter | null
  ) => {
    // MathJax keeps whatever \newcommand defines for every later typeset, as
    // it does when a notebook defines macros in a markdown cell, so define
    // Macaulay2's once, in an element that is never shown.
    if (typesetter) {
      const definitions = document.createElement('div');
      definitions.textContent =
        '\\(' +
        Object.entries(macros)
          .map(([name, body]) => `\\newcommand{${name}}{${body}}`)
          .join('') +
        '\\)';
      void typesetter.typeset(definitions);
    }

    const language = {
      name: 'Macaulay2',
      // "m2" is how the fences in Macaulay2's own documentation are written
      alias: ['m2'],
      mime: 'text/x-macaulay2',
      // JupyterLab's theme doesn't color typeName or constant, so tag builtin
      // types and constants as tags and atoms, as the 0.3.x stream mode did
      support: cmMacaulay2({
        props: [
          styleTags({ BuiltinType: tags.tagName, BuiltinConstant: tags.atom })
        ]
      }),
      extensions: ['m2']
    };

    registry.addLanguage(language);

    // Neither kind of rendered Macaulay2 arrives highlighted: the kernel emits
    // documentation as raw HTML, which rendermime's markdown highlighter never
    // sees, and fenced macaulay2 blocks in markdown cells come out plain too.
    // Both carry the same class, so highlight them ourselves, using the same
    // language and the same theme-aware styles as the editor above.
    // Attribute selectors rather than .language-macaulay2, so that the case
    // of the fence -- "M2", "Macaulay2" -- does not matter, as it does not to
    // the language registry.
    const pending = ['macaulay2', 'm2']
      .map(name => `code[class~="language-${name}" i]:not([data-highlighted])`)
      .join(', ');

    const highlight = async (element: HTMLElement) => {
      // mark before awaiting, so a later callback cannot pick up the same
      // element while this one is still running
      element.dataset.highlighted = 'yes';
      const code = element.textContent ?? '';
      element.textContent = '';
      try {
        await registry.highlight(code, language, element);
      } catch (error) {
        // The element is emptied before the await, so a failure here would
        // otherwise leave the block blank with no way back to the source.
        // Put the text back unhighlighted and keep the marker, so a block
        // that cannot be parsed is not retried every time it is re-inserted.
        element.textContent = code;
        console.error('failed to highlight Macaulay2 code', error);
      }
    };

    const highlightIn = (root: HTMLElement) => {
      if (root.matches(pending)) {
        void highlight(root);
      }
      root
        .querySelectorAll<HTMLElement>(pending)
        .forEach(element => void highlight(element));
    };

    // anything rendered before we started watching
    highlightIn(document.body);

    observer = new MutationObserver(records => {
      records.forEach(record => {
        record.addedNodes.forEach(node => {
          if (node instanceof HTMLElement) {
            highlightIn(node);
          }
        });
      });
    });

    observer.observe(document.body, { childList: true, subtree: true });
  },
  deactivate: () => {
    observer?.disconnect();
    observer = null;
  }
};

export default plugin;
