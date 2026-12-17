import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  captureDomSnapshot,
  clickDomElement,
  readDomContent,
  setDomInputValue,
} from '../src/lib/core/domBridge.js';

describe('domBridge', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <main>
        <h1>Demo Dashboard</h1>
        <div role="status">System ready</div>
        <label for="name-input">Customer Name</label>
        <input id="name-input" type="text" value="" />
        <label for="priority-select">Priority</label>
        <select id="priority-select">
          <option value="low">Low</option>
          <option value="high">High</option>
        </select>
        <label><input id="agree-box" type="checkbox" /> Accept Terms</label>
        <button id="save-btn" type="button">Save Changes</button>
        <button hidden id="hidden-btn" type="button">Hidden Action</button>
      </main>
      <div data-assistant-ignore="true">
        <button id="assistant-internal" type="button">Internal Assistant Button</button>
      </div>
    `;
  });

  it('captures interactive controls while excluding hidden and assistant-ignored nodes', () => {
    const snap = captureDomSnapshot();
    expect(snap.headings.map((h) => h.text)).toContain('Demo Dashboard');
    expect(snap.alerts).toContain('System ready');

    const labels = snap.controls.map((c) => c.label);
    expect(labels).toContain('Customer Name');
    expect(labels).toContain('Priority');
    expect(labels).toContain('Save Changes');
    expect(labels).not.toContain('Hidden Action');
    expect(labels).not.toContain('Internal Assistant Button');
  });

  it('clicks buttons by label or aid and updates inputs/selects/checkboxes', () => {
    const clicked = vi.fn();
    document.getElementById('save-btn').addEventListener('click', clicked);

    const clickRes = clickDomElement({ label: 'Save Changes' });
    expect(clickRes.ok).toBe(true);
    expect(clicked).toHaveBeenCalledTimes(1);

    const inputRes = setDomInputValue({ label: 'Customer Name', value: 'Shiva' });
    expect(inputRes.ok).toBe(true);
    expect(document.getElementById('name-input').value).toBe('Shiva');

    const selectRes = setDomInputValue({ label: 'Priority', value: 'High' });
    expect(selectRes.ok).toBe(true);
    expect(document.getElementById('priority-select').value).toBe('high');

    const checkRes = setDomInputValue({ label: 'Accept Terms', checked: true });
    expect(checkRes.ok).toBe(true);
    expect(document.getElementById('agree-box').checked).toBe(true);
  });

  it('reads page text without assistant widget content', () => {
    const content = readDomContent();
    expect(content.text).toContain('Demo Dashboard');
    expect(content.text).not.toContain('Internal Assistant Button');
  });
});
