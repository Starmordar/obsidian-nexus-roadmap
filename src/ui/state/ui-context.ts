import { createContext } from 'svelte';

import type { SkillTreeContextValue } from './types.ts';

const [getSkillTreeContext, setSkillTreeContext] = createContext<SkillTreeContextValue>();

export { getSkillTreeContext, setSkillTreeContext };
