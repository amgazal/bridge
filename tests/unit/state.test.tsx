// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { BridgeProvider } from '../../src/state/BridgeProvider';
import { useBridge } from '../../src/hooks/useBridge';
import { DEMO_STATE } from '../../src/data/demoScenario';
import { analyzeOfferLetter } from '../../src/utils/offerLetterAnalyzer';
import { profileProgress } from '../../src/workflows/cpt/progress';

const mount = () => renderHook(useBridge, { wrapper: BridgeProvider }).result;
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});
it('isolates demo edits', () => {
  const r = mount();
  act(() => r.current.setWorksheetAnswer('work-address', 'Example'));
  const before = localStorage.getItem('bridge.state');
  act(() => r.current.startDemo());
  act(() => r.current.setWorksheetAnswer('work-address', 'Demo'));
  expect(localStorage.getItem('bridge.state')).toBe(before);
});
it.each([1, 2, 3])('sanitizes version %i and retains personal fields', (version) => {
  const { cpt, profile } = DEMO_STATE;
  const key = version === 3 ? 'bridge.state' : 'bridge.state.v' + version;
  const data = { ...cpt, offerLetter: { text: 'fictional private text' } };
  localStorage.setItem(
    key,
    JSON.stringify({ version, profile, ...(version === 1 ? data : { cpt: data }) }),
  );
  const r = mount();
  expect(r.current.state.profile).toEqual(profile);
  expect(r.current.state.cpt.offerLetter.text).toBe('');
  expect(localStorage.getItem('bridge.state')).toContain(profile.major);
  expect(JSON.stringify(localStorage)).not.toContain('fictional private text');
});
it('clears owned keys only', () => {
  for (const key of ['bridge.state', 'bridge.state.v1', 'bridge.state.v2', 'unrelated'])
    localStorage.setItem(key, '{}');
  const r = mount();
  act(() => r.current.resetAll());
  expect(Object.keys(localStorage)).toEqual(['unrelated']);
});
it.each([
  '{',
  '{"version":3,"profile":{"major":42}}',
  '{"version":3,"cpt":{"worksheet":{"work-address":12}}}',
])('recovers invalid records %#', (raw) => {
  localStorage.setItem('bridge.state', raw);
  const r = mount();
  expect(profileProgress(r.current.state).isComplete).toBe(false);
  expect(r.current.state.cpt.worksheet).toEqual({});
});
it('reports write failures and recovers on the next save', () => {
  const r = mount();
  const write = vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new Error('Quota');
  });
  act(() => r.current.setWorksheetAnswer('work-address', 'Example'));
  expect(r.current.storageError).toBe(true);
  expect(r.current.state.cpt.worksheet['work-address']).toBe('Example');
  write.mockRestore();
  act(() => r.current.setWorksheetAnswer('work-address', 'Example 2'));
  expect(r.current.storageError).toBe(false);
});
it('reports failed deletion and still clears remaining keys', () => {
  const r = mount();
  localStorage.setItem('bridge.state.v2', '{}');
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementationOnce(() => {
    throw new Error('Denied');
  });
  act(() => r.current.resetAll());
  expect(r.current.storageError).toBe(true);
  expect(localStorage.getItem('bridge.state.v2')).toBeNull();
});
it('reports blocked reads', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('Denied');
  });
  expect(mount().current.storageError).toBe(true);
});
it.each(['reset', 'demo', 'exit demo'])(
  'disregards a late write after %s even if cancellation is ignored',
  async (change) => {
    const r = mount();
    if (change === 'exit demo') act(() => r.current.startDemo());
    const save = r.current.saveOfferLetter;
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    }).then(() => {
      save({
        text: 'Old synthetic letter',
        analysis: analyzeOfferLetter('Old synthetic letter', DEMO_STATE.cpt.internship),
        usedDemoLetter: false,
      });
    });
    act(() => {
      if (change === 'reset') r.current.resetAll();
      else if (change === 'demo') r.current.startDemo();
      else r.current.exitDemo();
    });
    act(() =>
      r.current.saveOfferLetter({
        text: 'New synthetic letter',
        analysis: analyzeOfferLetter('New synthetic letter', DEMO_STATE.cpt.internship),
        usedDemoLetter: false,
      }),
    );
    await act(async () => {
      release();
      await pending;
    });
    expect(r.current.state.cpt.offerLetter.text).toBe('New synthetic letter');
  },
);
it('ignores malformed analysis and keeps valid fields', () => {
  localStorage.setItem(
    'bridge.state',
    JSON.stringify({
      ...DEMO_STATE,
      demoMode: false,
      cpt: { result: { statuses: { bogus: 'present' } }, worksheet: { supervisor: 'Example' } },
    }),
  );
  const r = mount();
  expect(r.current.state.cpt.offerLetter.analysis).toBeNull();
  expect(r.current.state.cpt.worksheet.supervisor).toBe('Example');
});
