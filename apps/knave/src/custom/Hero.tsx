import dryBones from '@/ui/dry-bones.jpg';

/** The engraving of the Home page. The stylesheet lays the name and the edition over its foot. */
export default function Hero() {
  return (
    <>
      <p className="hero__edition">A KNAVE 2E COMPANION</p>
      <figure className="hero__engraving">
        <img src={dryBones} width="1000" height="1236" alt="Engraving: skeletons rise from a valley of bones beneath a crescent moon" />
        <figcaption>Gustave Doré, The Vision of the Valley of Dry Bones</figcaption>
      </figure>
      <p className="lede">Make your character, keep the party together, and roll where the whole table can see.</p>
    </>
  );
}
