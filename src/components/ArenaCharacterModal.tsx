import { Modal } from "./Modal";
import { ArenaEquipmentSlot } from "./ArenaEquipmentSlot";
import { statIconUrl, type StatIcon } from "../characters/stat-icon";
import { rarityHaloFilter } from "../rarity/rarity-halo";
import { isMythicWingsIconUrl } from "../rarity/rarity-stars-icon";
import type { PvpAttackDetail, PvpCharacterDetails } from "../pvp/pvp-character-details";
import type { PvpCharacterSlot } from "../pvp/pvp-view-model";

const panelClass = "rounded-lg border border-black/10 p-2 dark:border-white/15";
const sectionTitleClass = "text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400";

function StatCell({ icon, label, value }: { icon: StatIcon; label: string; value: string }) {
  return (
    <div className={`${panelClass} flex items-center gap-2`} title={label}>
      <img src={statIconUrl(icon)} alt={label} className="h-7 w-7 shrink-0 object-contain" />
      <span className="font-semibold">{value}</span>
    </div>
  );
}

function AttackRow({ label, icon, attack }: { label: string; icon: StatIcon; attack: PvpAttackDetail }) {
  return (
    <div className="flex items-center gap-2">
      <img src={statIconUrl(icon)} alt={label} className="h-6 w-6 shrink-0 object-contain" />
      <span className="w-14 shrink-0 text-sm text-neutral-500 dark:text-neutral-400">{label}</span>
      <img src={attack.iconUrl} alt={attack.damageType} title={attack.damageType} className="h-7 w-7 shrink-0" />
      <span className="text-sm">
        {attack.damageType} · {attack.hits} {attack.hits === 1 ? "hit" : "hits"}
        {attack.range !== null && ` · range ${attack.range}`}
      </span>
    </div>
  );
}

// One layout for every screen size: a single column that never relies on hover (the trait icons'
// title tooltips are a bonus, nothing here is only reachable that way), inside a Modal capped at
// max-w-md and scrollable past 80vh, so a phone gets the same card a desktop does, just narrower.
function CharacterDetails({ unit, details }: { unit: PvpCharacterSlot; details: PvpCharacterDetails }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="relative h-[83px] w-[83px] shrink-0" style={{ isolation: "isolate" }}>
          <img
            src={unit.portraitUrl}
            alt={unit.name}
            className="h-[83px] w-[83px] rounded-full object-cover"
            style={{ filter: rarityHaloFilter(unit.rarity) }}
          />
          <img
            src={unit.rankIconUrl}
            title="Rank"
            className="absolute -bottom-[10px] left-1/2 h-[31px] w-[31px] -translate-x-1/2 rounded-full"
          />
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-lg font-semibold">{unit.name}</h2>
          {unit.starIconUrls.length > 0 && (
            <div className="flex gap-px">
              {unit.starIconUrls.map((url, i) => (
                <img key={i} src={url} className={isMythicWingsIconUrl(url) ? "h-4 w-auto" : "h-4 w-4"} />
              ))}
            </div>
          )}
          <span className="text-sm text-neutral-500 dark:text-neutral-400">
            Active {unit.activeLevel ?? "-"} · Passive {unit.passiveLevel ?? "-"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <StatCell icon="health" label="Health" value={details.health.toLocaleString()} />
        <StatCell icon="damage" label="Damage" value={details.damage.toLocaleString()} />
        <StatCell icon="armor" label="Armor" value={details.armor.toLocaleString()} />
      </div>
      {(details.crit || details.block) && (
        <div className="grid grid-cols-2 gap-2">
          {details.crit && (
            <StatCell
              icon="critDamage"
              label="Crit chance / damage"
              value={`${details.crit.chance}% · +${details.crit.damage}`}
            />
          )}
          {details.block && (
            <StatCell
              icon="block"
              label="Block chance / damage"
              value={`${details.block.chance}% · +${details.block.damage}`}
            />
          )}
        </div>
      )}

      <section className="flex flex-col gap-2">
        <h3 className={sectionTitleClass}>Attacks</h3>
        <AttackRow label="Melee" icon="melee" attack={details.melee} />
        {details.ranged && <AttackRow label="Ranged" icon="ranged" attack={details.ranged} />}
      </section>

      {details.traits.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className={sectionTitleClass}>Traits</h3>
          <div className="flex flex-wrap gap-2">
            {details.traits.map((trait) => (
              <img key={trait.trait} src={trait.iconUrl} alt={trait.trait} title={trait.trait} className="h-9 w-9" />
            ))}
          </div>
        </section>
      )}

      <section className="flex flex-col gap-2">
        <h3 className={sectionTitleClass}>Equipment</h3>
        {details.equipment.map((equipment, i) =>
          equipment ? (
            <div key={i} className={`${panelClass} flex items-start gap-3`}>
              <div className="shrink-0 pt-1">
                <ArenaEquipmentSlot equipment={equipment} />
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium">{equipment.name}</span>
                <span className="text-xs text-neutral-500 dark:text-neutral-400">
                  Level {equipment.level}/{equipment.maxLevel}
                  {equipment.isRelic && " · Relic"}
                </span>
                {equipment.stats.map((stat) => (
                  <div key={stat.label} className="flex justify-between gap-2 text-sm">
                    <span className="text-neutral-600 dark:text-neutral-300">{stat.label}</span>
                    <span className="font-semibold">{stat.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div key={i} className={`${panelClass} text-sm text-neutral-500 dark:text-neutral-400`}>
              Empty slot
            </div>
          ),
        )}
      </section>
    </div>
  );
}

export function ArenaCharacterModal({
  unit,
  onClose,
}: {
  unit: PvpCharacterSlot & { details: PvpCharacterDetails };
  onClose: () => void;
}) {
  return (
    <Modal onClose={onClose} narrow>
      <CharacterDetails unit={unit} details={unit.details} />
    </Modal>
  );
}
