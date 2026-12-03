// @ts-check

export const SCHEMA_URL = 'https://raw.githubusercontent.com/j-ned/labelsync-pro/master/schema/labels.schema.json';

/**
 * Describes the labels a repository already has as a config file, the starting point for a new setup.
 * @param {import('./plan.mjs').RemoteLabel[]} labels
 */
export function exportConfig(labels) {
  if (labels.length === 0) throw new Error('the repository has no labels to export');
  return {
    $schema: SCHEMA_URL,
    labels: labels.map(({ name, color, description }) => ({
      name,
      color: color.toLowerCase(),
      ...(description ? { description } : {}),
    })),
  };
}
