/** PLACEHOLDER homepage — replaced by the homepage work package. */
import { html } from '../build/html';
import type { PageDef } from '../build/types';

export const pages: PageDef[] = [{
  id: 'home', path: '/', kind: 'home', locales: ['en'],
  render: () => ({ title: 'Subtitle Studio', description: 'Placeholder', body: html`<h1>Subtitle Studio</h1>` })
}];
