import { useQuery } from '@tanstack/react-query';
import { Descriptions, Image, Modal, Spin, Tag, Typography } from 'antd';
import { listingsApi } from '@/api/endpoints/listings';
import { LISTING_STATUS, formatPrice } from '@/utils/status';
import type { ListingStatus } from '@/types/listing';

interface Props {
  listingId: string | null;
  onClose: () => void;
}

export default function ListingDetail({ listingId, onClose }: Props) {
  const { data, isLoading } = useQuery({
    queryKey: ['listing', listingId],
    queryFn: () => listingsApi.getOne(listingId!),
    enabled: !!listingId,
  });

  return (
    <Modal
      open={!!listingId}
      onCancel={onClose}
      footer={null}
      width={760}
      title="E‘lon tafsilotlari"
    >
      {isLoading || !data ? (
        <div style={{ textAlign: 'center', padding: 40 }}>
          <Spin />
        </div>
      ) : (
        <div>
          {/* Rasmlar galereyasi */}
          {data.photos && data.photos.length > 0 ? (
            <Image.PreviewGroup>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
                {data.photos.map((p, i) => (
                  <Image
                    key={i}
                    src={p.url}
                    width={140}
                    height={105}
                    style={{ objectFit: 'cover', borderRadius: 8 }}
                  />
                ))}
              </div>
            </Image.PreviewGroup>
          ) : (
            <div
              style={{
                background: '#F0EEF5',
                borderRadius: 8,
                padding: 24,
                textAlign: 'center',
                color: '#999',
                marginBottom: 16,
              }}
            >
              Rasm yo‘q
            </div>
          )}

          <Descriptions bordered size="small" column={2}>
            <Descriptions.Item label="Avtomobil" span={2}>
              <Typography.Text strong>
                {[data.make, data.model, data.year].filter(Boolean).join(' ') || '—'}
              </Typography.Text>
              {data.isSold && <Tag color="magenta" style={{ marginLeft: 8 }}>SOTILDI</Tag>}
            </Descriptions.Item>
            <Descriptions.Item label="Narx">{formatPrice(data.price, data.currency)}</Descriptions.Item>
            <Descriptions.Item label="Holat">
              <Tag color={LISTING_STATUS[data.status as ListingStatus]?.color}>
                {LISTING_STATUS[data.status as ListingStatus]?.text ?? data.status}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Yil">{data.year ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="Probeg">
              {data.mileage ? `${data.mileage.toLocaleString('ru-RU')} km` : '—'}
            </Descriptions.Item>
            <Descriptions.Item label="Hudud">{data.region ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="Rang">{data.color ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="Yoqilg‘i">{data.fuelType ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="Uzatma">{data.transmission ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="Pozitsiya" span={2}>{data.position ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="Holati (kraska)" span={2}>{data.condition ?? '—'}</Descriptions.Item>
            <Descriptions.Item label="Telefon" span={2}>
              <code>{data.contactPhone ?? '—'}</code>
            </Descriptions.Item>
          </Descriptions>

          {data.rawText && (
            <>
              <Typography.Text type="secondary" style={{ display: 'block', marginTop: 16, marginBottom: 4 }}>
                Xom matn (manba):
              </Typography.Text>
              <pre
                style={{
                  background: '#FAF9FE',
                  padding: 12,
                  borderRadius: 8,
                  whiteSpace: 'pre-wrap',
                  fontSize: 12,
                  maxHeight: 200,
                  overflow: 'auto',
                  margin: 0,
                }}
              >
                {data.rawText}
              </pre>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
