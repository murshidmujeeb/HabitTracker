import { useEffect, useState } from 'react';
import { Icon } from '../components/Icon';
import { REWARD_ART } from '../components/rewardArt';
import { rewardCard, shareCanvas } from '../components/shareCard';
import { Sheet } from '../components/Sheet';
import { buzz } from '../components/labels';
import { REWARDS, type RewardId, rewardById } from '../lib/rewards';

interface RewardSheetProps {
  /** The rewards to show: newly earned ones (the first is the star), or one from the collection. */
  ids: RewardId[];
  /** True when they were just earned: celebrate. */
  isNew: boolean;
  earned: boolean;
  owner: string;
  collected: number;
  onClose: () => void;
  notify: (text: string) => void;
}

/** The moment a reward is earned, or a closer look at one in the collection. */
export function RewardSheet({ ids, isNew, earned, owner, collected, onClose, notify }: RewardSheetProps) {
  const reward = rewardById(ids[0]);
  const others = ids.slice(1);
  const [sharing, setSharing] = useState(false);

  useEffect(() => { if (isNew) buzz(); }, [isNew]);

  const share = async () => {
    setSharing(true);
    try {
      const canvas = await rewardCard(reward, owner, collected, REWARDS.length);
      const result = await shareCanvas(canvas, `reward-${reward.id}.png`);
      if (result === 'saved') notify('Image saved. Share it from your photos or downloads.');
    } catch {
      notify('Couldn’t make the image. Try again.');
    } finally {
      setSharing(false);
    }
  };

  return (
    <Sheet title={reward.title} onClose={onClose} bare>
      <div className={`reward-view ${isNew ? 'is-new' : ''} ${earned ? '' : 'is-locked'}`}>
        <button type="button" className="icon-btn reward-close" onClick={onClose} aria-label="Close">
          <Icon name="close" size={20} />
        </button>
        <span className="eyebrow">{isNew ? (others.length ? `${ids.length} new rewards` : 'New reward') : earned ? 'Collected' : 'Not yet'}</span>
        <div className="reward-stage" aria-hidden="true">
          {isNew && <span className="reward-rays" />}
          <img className="reward-hero" src={REWARD_ART[reward.id]} alt="" width={220} height={220} />
          {!earned && <span className="reward-lock"><Icon name="lock" size={22} fill /></span>}
        </div>
        <h2>{reward.title}</h2>
        <p>{earned ? reward.text : `${reward.hint} to collect this one.`}</p>

        {others.length > 0 && (
          <div className="reward-others">
            {others.map(id => <img key={id} src={REWARD_ART[id]} alt={rewardById(id).title} width={52} height={52} />)}
            <span>Also new: {others.map(id => rewardById(id).title).join(', ')}</span>
          </div>
        )}

        <div className="stack">
          {earned && (
            <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => void share()} disabled={sharing}>
              <Icon name="share" size={19} /> {sharing ? 'Making your image…' : 'Share'}
            </button>
          )}
          <button type="button" className={`btn btn-block ${earned ? 'btn-ghost' : 'btn-secondary'}`} onClick={onClose}>
            {isNew ? 'Keep going' : 'Close'}
          </button>
        </div>
      </div>
    </Sheet>
  );
}
