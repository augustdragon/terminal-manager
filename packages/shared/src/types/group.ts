import { z } from 'zod';

export const SplitDirection = z.enum(['horizontal', 'vertical']);
export type SplitDirection = z.infer<typeof SplitDirection>;

/** A single pane within a tab */
export const PaneDefinitionSchema = z.object({
  profileId: z.string(),
  startingDirectory: z.string().optional(),
  splitDirection: SplitDirection.optional(),
  splitSize: z.number().min(0.1).max(0.9).optional(),
});

export type PaneDefinition = z.infer<typeof PaneDefinitionSchema>;

/** A tab containing one or more panes */
export const TabDefinitionSchema = z.object({
  title: z.string().optional(),
  panes: z.array(PaneDefinitionSchema).min(1),
});

export type TabDefinition = z.infer<typeof TabDefinitionSchema>;

/** A named group of tabs that launch together */
export const SessionGroupSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  icon: z.string().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  tabs: z.array(TabDefinitionSchema).min(1),
  tags: z.array(z.string()).optional(),
  sortOrder: z.number().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type SessionGroup = z.infer<typeof SessionGroupSchema>;

/** Schema for creating a new group */
export const CreateGroupSchema = SessionGroupSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type CreateGroup = z.infer<typeof CreateGroupSchema>;

/** Schema for updating a group (null clears a field) */
export const UpdateGroupSchema = CreateGroupSchema.partial().extend({
  icon: z.string().nullable().optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  tags: z.array(z.string()).nullable().optional(),
});

export type UpdateGroup = z.infer<typeof UpdateGroupSchema>;
