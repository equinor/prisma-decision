import { z } from 'zod';

// A button under the chat; `extras` are checkboxes whose messages are added to the message.
export const chatShortcutSchema = z.object({
	label: z.string().min(1),
	message: z.string().min(1),
	extras: z.array(z.object({ label: z.string().min(1), message: z.string().min(1) })).default([]),
});
