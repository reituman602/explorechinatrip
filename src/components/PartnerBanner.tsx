export type Offer = { href: string; subid: string; rel: string; creative?:Creative };

export type Creative = {
  brand: string;
  photo: string;
  title: string;
  detail: string;
  action: string;
};

export default function PartnerBanner({ offer, brand, photo, title, detail, action }: Creative & {offer:Offer}) {
  return (
    <aside className="partner-panel" aria-label={brand + ' affiliate offer'}>
      <img src={'/photos/' + photo + '-sm.webp'} alt="" loading="lazy" decoding="async" width="400" height="300" />
      <div>
        <span className="partner-label">Affiliate partner · {brand}</span>
        <strong>{title}</strong>
        <span className="partner-detail">{detail}</span>
        <a href={offer.href} rel={offer.rel} data-affiliate-subid={offer.subid}>
          {action} <span aria-hidden="true">↗</span>
        </a>
      </div>
    </aside>
  );
}
