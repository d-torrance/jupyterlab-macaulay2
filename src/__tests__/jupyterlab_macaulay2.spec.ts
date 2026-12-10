import { JupyterFrontEnd } from '@jupyterlab/application';
import {
  EditorLanguageRegistry,
  IEditorLanguageRegistry
} from '@jupyterlab/codemirror';
import { ILatexTypesetter } from '@jupyterlab/rendermime';
import plugin from '../index';

/**
 * The observer would otherwise outlive its test, with a fixture from an
 * earlier case being highlighted while a later one sets up.
 */
afterEach(() => {
  plugin.deactivate?.({} as JupyterFrontEnd);
  document.body.innerHTML = '';
});

const activate = async (): Promise<IEditorLanguageRegistry> => {
  const registry = new EditorLanguageRegistry();
  const activatePlugin = plugin.activate as (
    app: JupyterFrontEnd,
    registry: IEditorLanguageRegistry
  ) => Promise<void>;
  await activatePlugin({} as JupyterFrontEnd, registry);
  return registry;
};

const waitFor = async (predicate: () => boolean): Promise<void> => {
  for (let i = 0; i < 200; i++) {
    if (predicate()) {
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  throw new Error('timed out waiting for highlighting');
};

/** A documentation example: <pre><code class="language-macaulay2">. */
const docExample = (text: string): HTMLElement => {
  const pre = document.createElement('pre');
  const code = document.createElement('code');
  code.className = 'language-macaulay2';
  code.textContent = text;
  pre.appendChild(code);
  document.body.appendChild(pre);
  return code;
};

const highlighted = (element: HTMLElement) => () =>
  element.dataset.highlighted === 'yes' &&
  element.querySelectorAll('span').length > 0;

describe('plugin metadata', () => {
  it('is a Macaulay2 plugin that starts on its own', () => {
    expect(plugin.id).toBe('jupyterlab-macaulay2:plugin');
    expect(plugin.autoStart).toBe(true);
  });

  it('requires the editor language registry', () => {
    expect(plugin.requires).toContain(IEditorLanguageRegistry);
  });
});

describe('language registration', () => {
  it('registers Macaulay2 with its mime type and file extension', async () => {
    const registry = await activate();
    const language = registry
      .getLanguages()
      .find(candidate => candidate.name === 'Macaulay2');

    expect(language).toBeDefined();
    expect(language!.mime).toBe('text/x-macaulay2');
    expect(language!.extensions).toEqual(['m2']);
    expect(language!.support).toBeDefined();
  });

  it('answers to the m2 alias, whatever the case', async () => {
    const registry = await activate();
    expect(registry.findBest('m2')?.name).toBe('Macaulay2');
    expect(registry.findBest('M2')?.name).toBe('Macaulay2');
    expect(registry.findBest('macaulay2')?.name).toBe('Macaulay2');
  });

  it('makes the language reachable by mime type', async () => {
    const registry = await activate();
    expect(registry.findByMIME('text/x-macaulay2')?.name).toBe('Macaulay2');
  });
});

describe('highlighting Macaulay2 in output', () => {
  it('highlights blocks that are already present when it activates', async () => {
    const code = docExample('R = QQ[x,y]');
    await activate();
    await waitFor(highlighted(code));
  });

  it('highlights blocks added afterwards', async () => {
    await activate();
    const code = docExample('ideal(x,y)');
    await waitFor(highlighted(code));
  });

  it('highlights a code element added on its own', async () => {
    await activate();
    const code = document.createElement('code');
    code.className = 'language-macaulay2';
    code.textContent = 'isPrime 7';
    document.body.appendChild(code);
    await waitFor(highlighted(code));
  });

  it('highlights inline code outside a pre, as in Usage lines', async () => {
    await activate();
    const dd = document.createElement('dd');
    dd.innerHTML = '<code class="language-macaulay2">gcd(x,y,...)</code>';
    document.body.appendChild(dd);
    const code = dd.querySelector('code') as HTMLElement;
    await waitFor(highlighted(code));
  });

  it('preserves the original text exactly', async () => {
    await activate();
    const source = 'R = QQ[x,y]\nideal(x^2, x*y)';
    const code = docExample(source);
    await waitFor(highlighted(code));
    expect(code.textContent).toBe(source);
  });

  it('gives different tokens different styles', async () => {
    await activate();
    const code = docExample('if isPrime 5 then QQ else ZZ');
    await waitFor(highlighted(code));

    const classes = new Set(
      Array.from(code.querySelectorAll('span')).map(span => span.className)
    );
    expect(classes.size).toBeGreaterThan(1);
  });

  // registry.highlight() wraps only the tokens JupyterLab colors in spans
  it.each([
    ['QQ', 'f(QQ)'],
    ['Algorithm', 'f(Algorithm)'],
    ['QQ', 'TEST /// f(QQ) ///'],
    ['Algorithm', 'TEST /// f(Algorithm) ///']
  ])('styles the builtin %s in %s', async (word, source) => {
    await activate();
    const code = docExample(source);
    await waitFor(highlighted(code));

    const texts = Array.from(code.querySelectorAll('span')).map(
      span => span.textContent
    );
    expect(texts).toContain(word);
  });

  it('does not highlight a block it has already done', async () => {
    const registry = await activate();

    // somewhere the observer will see again when it is re-inserted
    const container = document.createElement('div');
    document.body.appendChild(container);
    const code = document.createElement('code');
    code.className = 'language-macaulay2';
    code.textContent = 'matrix{{1,2},{3,4}}';
    container.appendChild(code);
    await waitFor(highlighted(code));

    const highlight = jest.spyOn(registry, 'highlight');
    container.remove();
    document.body.appendChild(container);
    await new Promise(resolve => setTimeout(resolve, 50));

    expect(highlight).not.toHaveBeenCalled();
    highlight.mockRestore();
  });

  it('restores the source when highlighting fails', async () => {
    const registry = new EditorLanguageRegistry();
    jest.spyOn(registry, 'highlight').mockRejectedValue(new Error('boom'));
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});

    const source = 'R = QQ[x,y]';
    const code = docExample(source);
    const activatePlugin = plugin.activate as (
      app: JupyterFrontEnd,
      registry: IEditorLanguageRegistry
    ) => Promise<void>;
    await activatePlugin({} as JupyterFrontEnd, registry);

    await waitFor(() => error.mock.calls.length > 0);
    expect(code.textContent).toBe(source);
    error.mockRestore();
  });

  it('stops watching once the plugin is deactivated', async () => {
    await activate();
    plugin.deactivate?.({} as JupyterFrontEnd);

    const code = docExample('R = QQ[x,y]');
    await new Promise(resolve => setTimeout(resolve, 50));

    expect(code.dataset.highlighted).toBeUndefined();
    expect(code.querySelectorAll('span')).toHaveLength(0);
  });

  it.each(['m2', 'M2', 'Macaulay2'])(
    'highlights a block written as language-%s',
    async name => {
      await activate();
      const code = document.createElement('code');
      code.className = `language-${name}`;
      code.textContent = 'R = QQ[x,y]';
      document.body.appendChild(code);
      await waitFor(highlighted(code));
    }
  );

  it('leaves other languages alone', async () => {
    await activate();
    const code = document.createElement('code');
    code.className = 'language-python';
    code.textContent = 'import sys';
    document.body.appendChild(code);

    await new Promise(resolve => setTimeout(resolve, 50));
    expect(code.dataset.highlighted).toBeUndefined();
    expect(code.querySelectorAll('span')).toHaveLength(0);
  });
});

describe('TeX macros', () => {
  const activateWith = async (typesetter: ILatexTypesetter | null) => {
    const activatePlugin = plugin.activate as (
      app: JupyterFrontEnd,
      registry: IEditorLanguageRegistry,
      typesetter: ILatexTypesetter | null
    ) => Promise<void>;
    await activatePlugin(
      {} as JupyterFrontEnd,
      new EditorLanguageRegistry(),
      typesetter
    );
  };

  it('asks for the typesetter, but does not need one', async () => {
    expect(plugin.optional).toContain(ILatexTypesetter);
    await activateWith(null);
  });

  it('defines the macros Macaulay2 hardcodes, off the page', async () => {
    const typeset = jest.fn().mockResolvedValue(undefined);
    await activateWith({ typeset });

    expect(typeset).toHaveBeenCalledTimes(1);
    const element = typeset.mock.calls[0][0] as HTMLElement;
    expect(element.isConnected).toBe(false);
    const tex = element.textContent!;
    expect(tex.startsWith('\\(')).toBe(true);
    expect(tex.endsWith('\\)')).toBe(true);
    expect(tex).toContain('\\newcommand{\\PP}{\\mathbb{P}}');
    expect(tex).toContain('\\newcommand{\\OO}{\\mathcal{O}}');
    expect(tex).toContain('\\newcommand{\\Hom}{\\operatorname{Hom}}');
    expect(tex).toContain('\\newcommand{\\break}{\\\\}');
  });
});

describe('VectorGraphics', () => {
  // the pictures' inline handlers call these by name
  it.each(['gfxMouseDown', 'gfxToggleRotation'])(
    'defines %s for the inline handlers',
    name => {
      expect(typeof (window as any)[name]).toBe('function');
    }
  );
});
