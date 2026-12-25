import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getGraphDisplayName,
  isDefaultHiddenFolder,
  isFolderVisible,
  normalizeBasePathKey,
  normalizeFolderVisibility,
  setFolderVisibility,
} from '../src/model/topic-visibility.ts';

describe('topic-visibility', () => {
  it('marks folders starting with "." or "-" as hidden by default', () => {
    assert.equal(isDefaultHiddenFolder('.agents'), true);
    assert.equal(isDefaultHiddenFolder('.anki-import'), true);
    assert.equal(isDefaultHiddenFolder('- Overview'), true);
    assert.equal(isDefaultHiddenFolder('- Job Market'), true);
    assert.equal(isDefaultHiddenFolder('API Design'), false);
    assert.equal(isDefaultHiddenFolder('Feedback'), false);
  });

  it('applies default visibility and user overrides cleanly', () => {
    assert.equal(isFolderVisible({ folderName: 'Databases' }), true);
    assert.equal(isFolderVisible({ folderName: '- Overview' }), false);
    assert.equal(isFolderVisible({ folderName: '.agents' }), false);

    const afterHide = setFolderVisibility({
      folderName: 'Random',
      isVisible: false,
    });
    assert.deepEqual(afterHide, { hidden: ['Random'], shown: [] });
    assert.equal(isFolderVisible({ folderName: 'Random', overrides: afterHide }), false);

    // Restoring back to default removes the override instead of keeping stale state
    const afterRestore = setFolderVisibility({
      overrides: afterHide,
      folderName: 'Random',
      isVisible: true,
    });
    assert.deepEqual(afterRestore, { hidden: [], shown: [] });
    assert.equal(isFolderVisible({ folderName: 'Random', overrides: afterRestore }), true);

    // Explicitly enabling a "-" folder stores it under shown
    const afterShowDash = setFolderVisibility({
      folderName: '- Overview',
      isVisible: true,
    });
    assert.deepEqual(afterShowDash, { hidden: [], shown: ['- Overview'] });
    assert.equal(isFolderVisible({ folderName: '- Overview', overrides: afterShowDash }), true);

    // Disabling it again returns cleanly to empty overrides
    const afterHideDash = setFolderVisibility({
      overrides: afterShowDash,
      folderName: '- Overview',
      isVisible: false,
    });
    assert.deepEqual(afterHideDash, { hidden: [], shown: [] });
    assert.equal(isFolderVisible({ folderName: '- Overview', overrides: afterHideDash }), false);
  });

  it('normalizes persisted visibility maps and graph display names', () => {
    assert.equal(normalizeBasePathKey('/6 - Main Notes/2026 roadmap/'), '6 - Main Notes/2026 roadmap');
    assert.equal(normalizeBasePathKey('.'), '');
    assert.equal(getGraphDisplayName('6 - Main Notes/2026 roadmap'), '2026 roadmap');
    assert.equal(getGraphDisplayName(''), 'Vault Root');

    const normalized = normalizeFolderVisibility({
      '/6 - Main Notes/2026 roadmap/': {
        hidden: ['Random', 'Feedback', 'Random', 42],
        shown: ['- Overview'],
      },
      emptyFolder: { hidden: [], shown: [] },
    });

    assert.deepEqual(normalized, {
      '6 - Main Notes/2026 roadmap': {
        hidden: ['Feedback', 'Random'],
        shown: ['- Overview'],
      },
    });
  });
});
