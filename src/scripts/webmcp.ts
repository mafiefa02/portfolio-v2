type Input = Record<string, unknown>;
type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema?: object;
  annotations?: { readOnlyHint?: boolean };
  execute: (input: Input) => Promise<unknown>;
};
type ModelContext = { registerTool(tool: Tool): unknown };

declare global {
  interface Document {
    modelContext?: ModelContext;
  }
}

const radios = (name: string) => [...document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)];

// Through a change event, so the page's own script saves and repaints as for a click.
function choose(name: string, value: string) {
  const input = radios(name).find((i) => i.value === value);
  if (!input || input.checked) return;
  input.checked = true;
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

const tools: Tool[] = [
  {
    name: 'get_experience',
    title: 'Experience',
    description:
      "Afief Abdurrahman's work history, projects, awards and education. Each job highlight and project has `text`, the one-line summary the page shows, and `detail`, the full record with the numbers and how the work was done. Jobs may also have `notes`: smaller work the page leaves out. Quote `detail` and `notes` when asked about skills, stack or results. Employers are described, not named, on purpose.",
    annotations: { readOnlyHint: true },
    inputSchema: { type: 'object', properties: {} },
    execute: async () => (await fetch('/experience.json')).json(),
  },
  {
    name: 'draft_email',
    title: 'Draft an email',
    description:
      'Drafts an email to Afief and returns a mailto: link. Open the link so the visitor can read and send it themselves; nothing is sent by this tool.',
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: 'object',
      properties: {
        subject: { type: 'string', description: 'Short subject line, e.g. "Freelance inquiry: iOS app".' },
        body: { type: 'string', description: 'The message, in the visitor’s words.' },
      },
      required: ['subject'],
    },
    execute: async (input) => {
      const to = document.querySelector<HTMLElement>('[data-copy-email]')?.dataset.email ?? '';
      const query = new URLSearchParams({ subject: String(input.subject ?? '') });
      if (typeof input.body === 'string' && input.body) query.set('body', input.body);
      // URLSearchParams writes spaces as "+", which mail apps show literally.
      return { to, mailto: `mailto:${to}?${query.toString().replaceAll('+', '%20')}` };
    },
  },
  {
    name: 'set_theme',
    title: 'Change the look',
    description: "Switches the page's colour mode (light, dark or system) and accent theme, as the switch at the top does.",
    inputSchema: {
      type: 'object',
      properties: {
        mode: { type: 'string', enum: radios('mode').map((i) => i.value) },
        theme: { type: 'string', enum: radios('theme').map((i) => i.value) },
      },
    },
    execute: async (input) => {
      for (const name of ['mode', 'theme'] as const) {
        if (typeof input[name] === 'string') choose(name, input[name]);
      }
      const current = (name: string) => radios(name).find((i) => i.checked)?.value;
      return { mode: current('mode'), theme: current('theme') };
    },
  },
];

const context = document.modelContext;
for (const tool of tools) {
  // One tool the browser refuses should not take the others down with it.
  Promise.resolve()
    .then(() => context?.registerTool(tool))
    .catch(() => {});
}

// Nothing here is imported, but this makes the file a module, so it can be loaded lazily.
export {};
