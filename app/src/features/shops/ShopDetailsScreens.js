import React, { useState } from 'react';
import { Linking, Text, TouchableOpacity, View } from 'react-native';
import {
  BadgeCheck,
  Clock,
  EllipsisVertical,
  Flag,
  Images,
  MessageCircle,
  MessageCircleOff,
  Navigation,
  PackageCheck,
  PackageX,
  Settings,
  ShoppingBasket,
  Star,
  Store,
} from 'lucide-react-native';
import {
  ActionMenu,
  AppHeader,
  ButtonRow,
  Card,
  CardGrid,
  CategoryChip,
  DemoNotice,
  DetailList,
  Divider,
  EmptyState,
  GlobalSearchBar,
  HeroHeader,
  HeroIconButton,
  MapPreview,
  NotFoundGate,
  PrimaryButton,
  RatingStars,
  PhotoGallery,
  ReportDialog,
  ReviewItem,
  SaveButton,
  Screen,
  SecondaryButton,
  SectionHeading,
  ShopCard,
  ShopProductCard,
  StatusPill,
  UserRow,
  useAction,
  useRemote,
} from '../../core/components';
import { iconFor } from '../../core/modules';
import { useNav } from '../../core/navigation/NavigationContext';
import { colors, layout, spacing, type, createStyles } from '../../core/theme';
import { formatPrice, matchesQuery, pluralize } from '../../core/utils/format';
import { hoursRows, hoursStatus, weeklyHoursOf } from '../../core/utils/hours';
import { labelFor } from '../../data/catalog';
import { inboxRepository, profileRepository, shopsRepository } from '../../data/repositories';
import { useAppState } from '../../data/store';

const VERIFICATION = {
  verified: { label: 'Verified', tone: 'info', icon: BadgeCheck },
  pending: { label: 'Verification pending', tone: 'warning' },
};

const MissingShop = ({ title = 'Shop', remote }) => (
  <Screen header={<AppHeader title={title} />}>
    <NotFoundGate remote={remote}>
      <EmptyState icon={PackageX} title="This shop is not available" message="It may have been removed." />
    </NotFoundGate>
  </Screen>
);

// Loads a shop into the cache for a screen, with its catalogue and reviews
// when asked.
const useShop = (shopId, { products = false, reviews = false } = {}) => {
  const state = useAppState();
  const shop = shopsRepository.getById(state, shopId);
  const remote = useRemote(() => shopsRepository.loadOne(shopId), [shopId], { cached: !!shop, enabled: !!shopId });
  const productsRemote = useRemote(() => shopsRepository.loadProducts(shopId), [shopId], {
    cached: state.shopProducts.some((p) => p.shopId === shopId),
    enabled: products && !!shop,
  });
  const reviewsRemote = useRemote(() => shopsRepository.loadReviews(shopId), [shopId], {
    cached: true,
    silent: products,
    enabled: reviews && !!shop,
  });
  return { state, shop, remote, productsRemote, reviewsRemote };
};

// Opens the chat with the shop's owner.
const useShopChat = (shop) => {
  const nav = useNav();
  const { run, pending } = useAction();
  const start = () =>
    run(() => inboxRepository.startConversation(shop.ownerId, { type: 'shop', id: shop.id, title: shop.name }), {
      onSuccess: (conversationId) => nav.navigate('Conversation', { conversationId }),
    });
  return { start, pending };
};

// ---- Shop details ----------------------------------------------------------


export const ShopDetailsScreen = ({ route }) => {
  const nav = useNav();
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const { state, shop, remote } = useShop(route.shopId, { products: true, reviews: true });
  const chat = useShopChat(shop || {});
  if (!shop) {
    return <MissingShop remote={remote} />;
  }

  const mine = profileRepository.isMe(state, shop.ownerId);
  const rating = shopsRepository.rating(state, shop.id);
  const reviews = shopsRepository.reviews(state, shop.id);
  const products = shopsRepository.products(state, shop.id);
  const photos = shopsRepository.photos(shop);
  const verification = VERIFICATION[shop.verification];

  const messageShop = chat.start;
  const takesMessages = shop.contactPreferences?.inAppMessages !== false;
  // Shops registered with free-text hours have no times to check.
  const ranges = weeklyHoursOf(shop);
  const status = hoursStatus(ranges);
  const directions = () => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(shop.address)}`).catch(() => {});

  const footer = mine ? (
    <PrimaryButton label="Manage shop" icon={Settings} onPress={() => nav.navigate('ManageShop')} />
  ) : (
    <ButtonRow>
      {takesMessages ? (
        <PrimaryButton label="Message shop" icon={MessageCircle} onPress={messageShop} loading={chat.pending} style={layout.flex} />
      ) : (
        <PrimaryButton label="Not taking messages" icon={MessageCircleOff} disabled style={layout.flex} />
      )}
      <SecondaryButton label="Directions" icon={Navigation} variant="outline" onPress={directions} style={layout.flex} />
    </ButtonRow>
  );

  return (
    <Screen footer={footer}>
      <HeroHeader
        image={shop.coverUri}
        icon={iconFor('shop', shop.category)}
        label={`${shop.name} cover photo`}
        title={shop.name}
        subtitle={labelFor('shopCategory', shop.category)}
        right={
          <>
            <SaveButton kind="shop" targetId={shop.id} floating style={styles.heroSave} />
            {mine ? null : <HeroIconButton icon={EllipsisVertical} label="More options" onPress={() => setMenuOpen(true)} />}
          </>
        }
      />

      <View style={styles.body}>
        <View style={[layout.wrap, styles.statusRow]}>
          {status ? <StatusPill label={status.label} icon={Clock} tone={status.open ? 'success' : 'neutral'} /> : null}
          {verification ? <StatusPill label={verification.label} tone={verification.tone} icon={verification.icon} /> : null}
        </View>
        <TouchableOpacity
          style={styles.ratingRow}
          onPress={() => nav.navigate('ShopReviews', { shopId: shop.id })}
          accessibilityRole="button"
          accessibilityLabel={rating.count ? `Rated ${rating.average.toFixed(1)} from ${pluralize(rating.count, 'review')}` : 'No reviews yet. Write one.'}
        >
          <RatingStars rating={rating.average} count={rating.count} size={15} />
          <Text style={styles.reviewLink}>{rating.count ? 'See reviews' : 'Write a review'}</Text>
        </TouchableOpacity>
        <Text style={[type.body, styles.description]}>{shop.description}</Text>
      </View>

      {photos.length > 0 || mine ? (
        <>
          <SectionHeading
            title={`Photos (${photos.length})`}
            icon={Images}
            actionLabel={mine ? 'Add photos' : undefined}
            onAction={() => nav.navigate('ManageShop')}
          />
          {photos.length > 0 ? (
            <PhotoGallery photos={photos} label={`${shop.name} photo`} />
          ) : (
            <Text style={[type.caption, layout.px]}>Add photos of your shop front, inside and products so neighbours know it when they see it.</Text>
          )}
        </>
      ) : null}

      <View style={layout.block}>
        <Card style={styles.ownerCard}>
          <UserRow userId={shop.ownerId} caption={mine ? 'Your shop' : 'Owner'} />
        </Card>
      </View>

      <DetailList
        style={styles.block}
        rows={[
          { label: 'Address', value: shop.address },
          ...(ranges.length ? hoursRows(ranges) : (shop.hours || []).map((row) => ({ label: row.label, value: row.value }))),
          {
            label: 'Contact',
            value: takesMessages ? 'Messages on Nukkd' : 'Visit in person',
          },
        ]}
      />
      <MapPreview label={shop.name} style={styles.block} />

      <SectionHeading
        title={`Popular items (${products.length})`}
        icon={ShoppingBasket}
        actionLabel={products.length > 0 ? 'Catalogue' : undefined}
        onAction={() => nav.navigate('ShopCatalogue', { shopId: shop.id })}
      />
      {products.length === 0 ? (
        <EmptyState compact icon={ShoppingBasket} title="No items yet" message="This shop has not added products to its catalogue." />
      ) : (
        <View style={[layout.wrap, layout.px]}>
          {products.slice(0, 8).map((product) => (
            <CategoryChip
              key={product.id}
              label={`${product.name} · ${formatPrice(product.price)}`}
              onPress={() => nav.navigate('ShopProductDetails', { productId: product.id })}
            />
          ))}
        </View>
      )}

      <SectionHeading
        title="Reviews"
        icon={Star}
        actionLabel={reviews.length > 0 ? 'See all' : 'Write one'}
        onAction={() => nav.navigate('ShopReviews', { shopId: shop.id })}
      />
      <Card style={styles.reviewCard}>
        {reviews.length === 0 ? (
          <Text style={type.body}>No reviews yet. Be the first to share your experience.</Text>
        ) : (
          reviews.slice(0, 2).map((review, index) => (
            <View key={review.id}>
              {index > 0 ? <Divider /> : null}
              <ReviewItem review={review} />
            </View>
          ))
        )}
      </Card>

      <ActionMenu
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        actions={[{ label: 'Report shop', icon: Flag, destructive: true, onPress: () => setReportOpen(true) }]}
      />
      <ReportDialog visible={reportOpen} targetType="shop" targetId={shop.id} onClose={() => setReportOpen(false)} />
    </Screen>
  );
};

// ---- Catalogue -------------------------------------------------------------

export const ShopCatalogueScreen = ({ route }) => {
  const [query, setQuery] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);

  const { state, shop, remote, productsRemote } = useShop(route.shopId, { products: true });
  if (!shop) {
    return <MissingShop title="Catalogue" remote={remote} />;
  }
  const products = shopsRepository
    .products(state, shop.id)
    .filter((p) => (!inStockOnly || p.inStock) && matchesQuery(query, p.name, p.description));

  return (
    <Screen header={<AppHeader title="Catalogue" subtitle={shop.name} />}>
      <View style={[layout.px, styles.search]}>
        <GlobalSearchBar value={query} onChangeText={setQuery} placeholder={`Search in ${shop.name}`} />
      </View>
      <View style={[layout.rowBetween, layout.px, styles.catalogueBar]}>
        <Text style={type.caption}>{pluralize(products.length, 'item')}</Text>
        <CategoryChip label="In stock only" selected={inStockOnly} onPress={() => setInStockOnly((v) => !v)} />
      </View>
      {products.length === 0 && productsRemote.status !== 'ready' ? (
        <NotFoundGate remote={productsRemote} />
      ) : products.length === 0 ? (
        <EmptyState
          icon={ShoppingBasket}
          title="No items match"
          message="Try another search or include out-of-stock items."
          actionLabel="Clear"
          onAction={() => {
            setQuery('');
            setInStockOnly(false);
          }}
        />
      ) : (
        <CardGrid items={products} renderItem={(product) => <ShopProductCard product={product} />} />
      )}
    </Screen>
  );
};

// ---- Shop product details --------------------------------------------------

export const ShopProductDetailsScreen = ({ route }) => {
  const nav = useNav();
  const state = useAppState();
  const product = shopsRepository.productById(state, route.productId);
  const shop = product ? shopsRepository.getById(state, product.shopId) : null;
  const remote = useRemote(() => shopsRepository.loadProduct(route.productId), [route.productId], {
    cached: !!product && !!shop,
    enabled: !!route.productId,
  });
  const chat = useShopChat(shop || {});

  if (!product || !shop) {
    return (
      <Screen header={<AppHeader title="Item" />}>
        <NotFoundGate remote={remote}>
          <EmptyState icon={PackageX} title="This item is no longer listed" message="The shop may have removed it from the catalogue." />
        </NotFoundGate>
      </Screen>
    );
  }

  const mine = profileRepository.isMe(state, shop.ownerId);
  const ask = chat.start;

  return (
    <Screen
      footer={
        mine ? (
          <SecondaryButton label="Manage catalogue" icon={Settings} onPress={() => nav.navigate('ManageShop')} />
        ) : (
          <PrimaryButton
            label="Ask the shop about this item"
            icon={MessageCircle}
            onPress={ask}
            loading={chat.pending}
            disabled={shop.contactPreferences?.inAppMessages === false}
          />
        )
      }
    >
      <HeroHeader image={product.imageUri} icon={Store} label={product.name} height={220} />
      <View style={styles.body}>
        <Text style={styles.price}>
          {formatPrice(product.price)} <Text style={type.body}>{product.unit}</Text>
        </Text>
        <Text style={type.h1}>{product.name}</Text>
        <StatusPill
          label={product.inStock ? 'In stock' : 'Out of stock'}
          icon={product.inStock ? PackageCheck : PackageX}
          tone={product.inStock ? 'success' : 'neutral'}
          style={styles.pills}
        />
        <Text style={[type.body, styles.description]}>{product.description || 'No description provided.'}</Text>
      </View>
      <DemoNotice
        tone="info"
        style={styles.notice}
        text="Nukkd does not take orders or payments. Message the shop or visit in person to buy."
      />
      <SectionHeading title="Sold by" icon={Store} />
      <View style={layout.px}>
        <ShopCard shop={shop} />
      </View>
    </Screen>
  );
};

const styles = createStyles(() => ({
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
  statusRow: { marginBottom: spacing.sm },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 32 },
  reviewLink: { fontSize: 13, fontWeight: '700', color: colors.primaryText },
  heroSave: { position: 'relative', top: 0, right: 0 },
  ownerCard: { paddingVertical: spacing.xs },
  block: { marginHorizontal: spacing.lg, marginTop: spacing.md },
  pills: { marginTop: spacing.sm },
  description: { marginTop: spacing.sm },
  reviewCard: { marginHorizontal: spacing.lg },
  search: { marginTop: spacing.lg },
  catalogueBar: { marginVertical: spacing.md },
  price: { fontSize: 24, lineHeight: 30, fontWeight: '800', color: colors.primaryText },
  notice: { marginHorizontal: spacing.lg, marginTop: spacing.lg },
}));
