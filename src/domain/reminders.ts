import { z } from 'zod';
const ReminderSchema = z.object({
  id: z.string().uuid(),
  instance_id: z.string().uuid(),
  title: z.string(),
  scheduled_local: z.string(),
  time_zone: z.string(),
  scheduled_at: z.string(),
  notification_consent: z.boolean(),
  revision: z.number().int().positive(),
  status: z.enum([
    'scheduled',
    'notifications_off',
    'dispatching',
    'queued',
    'cancelling',
    'delivered',
    'cancelled',
    'failed',
  ]),
});
export const ReminderListSchema = z.array(ReminderSchema);
export type Reminder = z.infer<typeof ReminderSchema>;
