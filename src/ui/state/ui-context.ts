import { getContext, setContext } from 'svelte';

import type { SkillTreeContextValue } from './types.ts';

const SKILL_TREE_CONTEXT_KEY = Symbol('skill-tree-ui-context');

function setSkillTreeContext(value: SkillTreeContextValue): void {
  setContext(SKILL_TREE_CONTEXT_KEY, value);
}

function getSkillTreeContext(): SkillTreeContextValue {
  const context = getContext<SkillTreeContextValue | undefined>(SKILL_TREE_CONTEXT_KEY);
  if (!context) {
    throw new Error('SkillTreeContext accessed outside SkillTreeApp');
  }

  return context;
}

export { getSkillTreeContext, setSkillTreeContext };
