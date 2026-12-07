import { context, reddit } from '@devvit/web/server';
import { GAME_DESCRIPTION } from '../../shared/copy';

export const createPost = async () => {
  const subredditName = context.subredditName;
  if (!subredditName) {
    throw new Error('subredditName is required');
  }

  return await reddit.submitCustomPost({
    title: 'ClatterTrack',
    subredditName,
    textFallback: {
      text: GAME_DESCRIPTION,
    },
  });
};
