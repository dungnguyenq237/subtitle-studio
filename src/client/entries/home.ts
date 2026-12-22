/** Client entry for the homepage (/) and the tools hub (/tools/). Page-specific code is loaded on demand. */
import '../../styles/home.css';
import { pageData } from '../lib/i18n';

if (pageData().pageId === 'tools') {
  void import('../tools/home/hub').then(m => m.initHub());
} else {
  void import('../tools/home/strip').then(m => m.initStrip());
  void import('../tools/home/workspace').then(m => m.initWorkspace());
  void import('../tools/home/demo').then(m => m.initDemo());
}
