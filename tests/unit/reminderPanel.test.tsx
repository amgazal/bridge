// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { AccountContext } from '../../src/auth/context';
import { ReminderPanel } from '../../src/features/dashboard/ReminderPanel';
import { BridgeProvider } from '../../src/state/BridgeProvider';
import { memoryRepository } from '../../src/persistence/repository';
import { useBridge } from '../../src/hooks/useBridge';

afterEach(cleanup);

function fixture() {
  const rpc = vi.fn((name: string, params: Record<string, unknown>) => ({
    abortSignal: async () => ({ error: null, data: name === 'bridge_reminder_list' ? [] : params }),
  }));
  const db = { rpc } as unknown as SupabaseClient;
  const controller = new AbortController();
  function Demo() {
    const { startDemo } = useBridge();
    return <button onClick={startDemo}>Demo</button>;
  }
  render(
    <AccountContext
      value={{
        db,
        client: db,
        recovery: () => db,
        signal: controller.signal,
        email: 'synthetic@example.test',
      }}
    >
      <BridgeProvider repository={memoryRepository()}>
        <Demo />
        <ReminderPanel />
      </BridgeProvider>
    </AccountContext>,
  );
  return { rpc, controller };
}

it('requires opt-in and submits wall time with its explicit timezone', async () => {
  const { rpc } = fixture();
  await screen.findByText('No reminders yet.');
  fireEvent.click(screen.getByText('Add reminder'));
  fireEvent.change(screen.getByLabelText('Reminder'), { target: { value: 'Synthetic task' } });
  fireEvent.change(screen.getByLabelText('Date and time'), {
    target: { value: '2030-01-03T14:45' },
  });
  fireEvent.change(screen.getByLabelText('Timezone'), { target: { value: 'UTC' } });
  const create = screen.getByRole('button', { name: 'Create reminder' }) as HTMLButtonElement;
  expect(create.disabled).toBe(true);
  expect(rpc).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(create);
  await waitFor(() =>
    expect(rpc).toHaveBeenCalledWith(
      'bridge_reminder_save',
      expect.objectContaining({
        title: 'Synthetic task',
        consent: true,
        time_zone: 'UTC',
        local_time: '2030-01-03 14:45:00',
        expected_revision: null,
        reminder_id: null,
      }),
    ),
  );
});
it('disables the account panel in demo and skips requests after session loss', async () => {
  const { rpc, controller } = fixture();
  await screen.findByText('No reminders yet.');
  controller.abort();
  fireEvent.click(screen.getByText('Refresh reminders'));
  fireEvent.click(screen.getByText('Demo'));
  expect(screen.queryByText('Your reminders')).toBeNull();
  expect(rpc).toHaveBeenCalledTimes(1);
});
