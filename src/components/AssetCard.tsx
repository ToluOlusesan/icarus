import { useState } from 'react';
import { CopyRegular, DownloadRegular, EyeRegular, Flag1Regular } from '@mingcute/react/core-regular';
import { Flag1Filled, WarningFilled } from '@mingcute/react/core-filled';
import type { Asset, Mode } from '../types';
import type { Flag } from '../lib/flags';
import { singleVariant } from '../lib/catalog';
import { downloadAsset } from '../lib/download';
import { copyAssetPng } from '../lib/images';
import { CheckDraw } from './CheckDraw';

function Swatch({ asset, mode }: { asset: Asset; mode: Mode }) {
  const v = asset[mode];
  return (
    <div className={`acard__swatch acard__swatch--${mode}`}>
      <span className="acard__tag">{mode}</span>
      {v ? (
        <img src={v.thumb} alt="" loading="lazy" decoding="async" />
      ) : (
        <span className="acard__missing">
          <WarningFilled size={15} />
          No {mode}
        </span>
      )}
    </div>
  );
}

/**
 * One library card. Paired assets show light + dark side by side; single
 * images show one swatch on the chosen ground. The whole card opens Preview;
 * hover reveals preview / flag / copy / download.
 */
export function AssetCard({
  asset,
  paired,
  wide,
  ground,
  flag,
  onPreview,
  onFlag,
}: {
  asset: Asset;
  paired: boolean;
  wide: boolean;
  ground: Mode;
  flag?: Flag;
  onPreview: () => void;
  onFlag: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const missing = paired && (!asset.light || !asset.dark) ? (asset.light ? 'dark' : 'light') : null;

  async function copy() {
    setCopied(true); // optimistic — green lands on the click itself
    try {
      await copyAssetPng(asset, paired ? 'light' : ground);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false); // copy failed — revert so green never lies
    }
  }

  return (
    <article className={`acard ${wide ? 'acard--wide' : ''}`} onClick={onPreview}>
      {paired ? (
        <div className="acard__pair">
          <Swatch asset={asset} mode="light" />
          <Swatch asset={asset} mode="dark" />
        </div>
      ) : (
        <div className={`acard__single acard__single--${ground}`}>
          <img src={singleVariant(asset).thumb} alt="" loading="lazy" decoding="async" />
        </div>
      )}

      <div className="acard__foot">
        <div className="acard__meta">
          <span className="acard__name" title={asset.name}>{asset.name}</span>
          {flag ? (
            <span
              className="acard__review"
              title={[flag.by && `Flagged by ${flag.by}`, flag.note, flag.at].filter(Boolean).join(' — ')}
            >
              <Flag1Filled size={11} />
              Review
            </span>
          ) : missing ? (
            <span className="acard__flag" title={`No ${missing}-mode file for this icon`}>
              <WarningFilled size={11} />
              {missing} missing
            </span>
          ) : (
            <span className="acard__ext">{singleVariant(asset).ext}</span>
          )}
        </div>
        {flag?.note && <p className="acard__note">{flag.note}</p>}
      </div>

      <div className="acard__actions" onClick={(e) => e.stopPropagation()}>
        <button title="Preview" onClick={onPreview}>
          <EyeRegular size={15} />
        </button>
        <button className={flag ? 'is-flagged' : ''} title={flag ? 'Remove review flag' : 'Flag for review'} onClick={onFlag}>
          {flag ? <Flag1Filled size={15} /> : <Flag1Regular size={15} />}
        </button>
        <button className={copied ? 'is-copied' : ''} title="Copy PNG" onClick={copy}>
          {copied ? <CheckDraw size={15} /> : <CopyRegular size={15} />}
        </button>
        <button title={`Download ${asset.name}`} onClick={() => downloadAsset(asset)}>
          <DownloadRegular size={15} />
        </button>
      </div>
    </article>
  );
}
