import { z } from 'zod';

/** Font configuration */
export const FontSchema = z.object({
  face: z.string().optional(),
  size: z.number().min(1).max(128).optional(),
  weight: z.string().optional(),
});

export type Font = z.infer<typeof FontSchema>;

/** A profile managed by Terminal Manager */
export const TMProfileSchema = z.object({
  id: z.string(),
  name: z.string().min(1),
  commandline: z.string().optional(),
  startingDirectory: z.string().optional(),
  icon: z.string().optional(),
  colorScheme: z.string().optional(),
  tabColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  backgroundImage: z.string().optional(),
  backgroundImageOpacity: z.number().min(0).max(1).optional(),
  font: FontSchema.optional(),
  opacity: z.number().min(0).max(100).optional(),
  useAcrylic: z.boolean().optional(),
  startupCommand: z.string().optional(),

  // Metadata
  importedFrom: z.string().optional(),
  wtGuid: z.string().optional(),
  tags: z.array(z.string()).optional(),
  sortOrder: z.number().optional(),
  isFavorite: z.boolean().optional(),
  lastLaunchedAt: z.string().optional(),
  notes: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type TMProfile = z.infer<typeof TMProfileSchema>;

/** Schema for creating a new profile (id and timestamps auto-generated) */
export const CreateProfileSchema = TMProfileSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type CreateProfile = z.infer<typeof CreateProfileSchema>;

/** Schema for updating a profile (all fields optional, null clears a field) */
export const UpdateProfileSchema = CreateProfileSchema.partial().extend({
  commandline: z.string().nullable().optional(),
  startingDirectory: z.string().nullable().optional(),
  icon: z.string().nullable().optional(),
  colorScheme: z.string().nullable().optional(),
  tabColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  backgroundImage: z.string().nullable().optional(),
  backgroundImageOpacity: z.number().min(0).max(1).nullable().optional(),
  font: FontSchema.nullable().optional(),
  opacity: z.number().min(0).max(100).nullable().optional(),
  useAcrylic: z.boolean().nullable().optional(),
  startupCommand: z.string().nullable().optional(),
  tags: z.array(z.string()).nullable().optional(),
  isFavorite: z.boolean().nullable().optional(),
  lastLaunchedAt: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export type UpdateProfile = z.infer<typeof UpdateProfileSchema>;
