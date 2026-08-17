export const APP_REPOSITORY_URL = 'https://github.com/THERentropy/Katrain-Go';
export const APP_REPOSITORY_LABEL = 'THERentropy/Katrain-Go';

export interface VersionMetadata {
  name: string;
  version: string;
  gitHash: string;
  commitDate: string;
  buildDate: string;
  repository: string;
}

export function createVersionMetadata({
  version,
  commit,
  commitDate,
  buildDate,
}: {
  version: string;
  commit: string;
  commitDate: string;
  buildDate: string;
}): VersionMetadata {
  return {
    name: 'Katrain Go',
    version,
    gitHash: commit,
    commitDate,
    buildDate,
    repository: APP_REPOSITORY_URL,
  };
}
