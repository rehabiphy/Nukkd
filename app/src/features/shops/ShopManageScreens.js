import React, { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { BadgeCheck, Check, CircleAlert, CircleHelp, Clock, Eye, Images, MessageCircle, PackageCheck, PackageX, Pencil, Plus, Send, ShoppingBasket, Star, Store, Trash2 } from 'lucide-react-native';
import {
  AppHeader,
  BottomSheet,
  ButtonRow,
  Card,
  ConfirmDialog,
  DemoNotice,
  Divider,
  EmptyState,
  FormField,
  FormSection,
  IconButton,
  ImagePickerField,
  LoadingState,
  NotFoundGate,
  PrimaryButton,
  RatingInput,
  RatingStars,
  ReviewItem,
  Screen,
  SecondaryButton,
  SectionHeading,
  SelectField,
  StatusPill,
  SwitchRow,
  useAction,
  useRemote,
  useToast,
} from '../../core/components';
import { useNav } from '../../core/navigation/NavigationContext';
import { colors, layout, radius, spacing, type, createStyles } from '../../core/theme';
import { formatPrice, pluralize } from '../../core/utils/format';
import { maxLength, minLength, numeric, required, validate } from '../../core/utils/validation';
import { SHOP_CATEGORIES, labelFor } from '../../data/catalog';
import { MAX_REVIEW_PHOTOS, MAX_SHOP_PHOTOS, profileRepository, shopsRepository } from '../../data/repositories';
import { getState, useAppState } from '../../data/store';
import { checkDays, defaultDays, toDays, weeklyHoursOf } from '../../core/utils/hours';
import { WeeklyHoursField } from './WeeklyHoursField';

// ---- Register / edit shop --------------------------------------------------

export const SHOP_RULES = {
  name: [required('Enter the shop name.'), minLength(3), maxLength(60)],
  category: [required('Choose a business category.')],
  description: [required('Describe what the shop sells.'), minLength(20, 'Add a little more detail (at least 20 characters).')],
  address: [required('Enter the public business address.'), minLength(8, 'Enter a fuller address customers can find.')],
  localityId: [required('Choose a locality.')],
  days: [(days) => checkDays(days)],
};

// Your shop, loaded from the server (null when you have none yet).
const useMyShop = () => {
  const state = useAppState();
  const shop = shopsRepository.mine(state);
  const remote = useRemote(() => shopsRepository.loadMine(), [], { cached: !!shop, enabled: !!state.currentUserId });
  return { state, shop, remote };
};

// Hours typed as free text by older versions of the app, shown as a reminder
// while the owner sets the real hours.
const hoursToText = (hours = []) => hours.map((h) => (h.label === 'Opening hours' ? h.value : `${h.label}: ${h.value}`)).join(', ');

// The form starts from the saved hours, or Monday to Saturday 10 AM – 8 PM.
const startingDays = (shop) => {
  const ranges = weeklyHoursOf(shop);
  return ranges.length ? toDays(ranges) : defaultDays();
};

export const ShopFormScreen = () => {
  const { shop, remote } = useMyShop();
  if (!shop && remote.status !== 'ready') {
    return (
      <Screen header={<AppHeader title="Your shop" />}>
        <NotFoundGate remote={remote} />
      </Screen>
    );
  }
  return <ShopForm existing={shop} />;
};

const ShopForm = ({ existing }) => {
  const nav = useNav();
  const state = useAppState();
  const toast = useToast();
  const { run, pending } = useAction();

  const [form, setForm] = useState(() =>
    existing
      ? {
          name: existing.name,
          category: existing.category,
          description: existing.description,
          address: existing.address,
          localityId: existing.localityId,
          days: startingDays(existing),
          inAppMessages: existing.contactPreferences?.inAppMessages !== false,
          photos: shopsRepository.photos(existing),
        }
      : {
          name: '',
          category: null,
          description: '',
          address: '',
          localityId: getState().selectedLocalityId,
          days: defaultDays(),
          inAppMessages: true,
          photos: [],
        },
  );
  const [errors, setErrors] = useState({});

  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const submit = () => {
    const result = validate(SHOP_RULES, form);
    setErrors(result.errors);
    if (!result.isValid) {
      toast.show('Fix the highlighted fields to continue.', 'error');
      return;
    }
    // The server says "weeklyHours"; the form keeps them per day.
    const onFieldErrors = ({ weeklyHours, ...fieldErrors }) =>
      setErrors((e) => ({ ...e, ...fieldErrors, ...(weeklyHours ? { days: weeklyHours } : {}) }));
    if (existing) {
      run(() => shopsRepository.update(existing.id, form), {
        // Saving a rejected shop sends it back for review.
        success: existing.verification === 'rejected' ? 'Saved and sent for review again' : 'Shop details updated',
        onFieldErrors,
        onSuccess: () => nav.goBack(),
      });
    } else {
      run(() => shopsRepository.register(form), {
        success: 'Shop registered. Verification is pending.',
        onFieldErrors,
        onSuccess: () => nav.replace('ManageShop'),
      });
    }
  };

  return (
    <Screen
      keyboard
      header={<AppHeader title={existing ? 'Edit shop details' : 'Register your shop'} />}
      footer={
        <PrimaryButton label={existing ? 'Save changes' : 'Register shop'} icon={existing ? Check : Store} onPress={submit} loading={pending} />
      }
    >
      {existing ? null : (
        <DemoNotice
          style={styles.notice}
          text="New shops start as “verification pending” until our team checks them."
        />
      )}
      <FormSection title="Business details">
        <FormField label="Shop name" required value={form.name} onChangeText={set('name')} error={errors.name} placeholder="e.g. Corner Bakery" maxLength={60} />
        <SelectField label="Business category" required options={SHOP_CATEGORIES} iconKind="shop" value={form.category} onChange={set('category')} error={errors.category} />
        <FormField
          label="Description"
          required
          multiline
          value={form.description}
          onChangeText={set('description')}
          error={errors.description}
          placeholder="What you sell and what makes the shop worth a visit"
          maxLength={400}
        />
      </FormSection>
      <FormSection title="Location and hours">
        <FormField
          label="Public business address"
          required
          value={form.address}
          onChangeText={set('address')}
          error={errors.address}
          placeholder="Shop number, building, road"
          helper="This is shown on your shop page. Do not enter a home address."
        />
        <SelectField
          label="Locality"
          required
          options={state.localities.map((l) => ({ id: l.id, label: l.name }))}
          value={form.localityId}
          onChange={set('localityId')}
          error={errors.localityId}
        />
      </FormSection>
      <FormSection title="Opening hours">
        <WeeklyHoursField
          days={form.days}
          onChange={set('days')}
          error={errors.days}
          note={existing && !weeklyHoursOf(existing).length ? hoursToText(existing.hours) : ''}
        />
      </FormSection>
      <FormSection title="Photos">
        <ImagePickerField
          label={null}
          images={form.photos}
          onChange={set('photos')}
          max={MAX_SHOP_PHOTOS}
          error={errors.photos}
          helper={`Up to ${MAX_SHOP_PHOTOS} photos: the shop front, inside and your products. The first one is the cover.`}
        />
      </FormSection>
      <FormSection title="Contact preferences">
        <SwitchRow
          icon={MessageCircle}
          label="Accept messages in Nukkd"
          description="Customers can message you from your shop page."
          value={form.inAppMessages}
          onValueChange={set('inAppMessages')}
        />
        <Text style={type.caption}>Your phone number is never shown by default.</Text>
      </FormSection>
    </Screen>
  );
};

// ---- Manage shop -----------------------------------------------------------

const PRODUCT_RULES = {
  name: [required('Enter the item name.'), minLength(2)],
  price: [required('Enter a price.'), numeric({ min: 0, message: 'Enter a valid price in rupees.' })],
};

const EMPTY_PRODUCT = { name: '', price: '', unit: '', description: '' };

const VERIFICATION_PILLS = {
  verified: { label: 'Verified', tone: 'primary', icon: BadgeCheck },
  pending: { label: 'Verification pending', tone: 'warning', icon: Clock },
  rejected: { label: 'Rejected', tone: 'danger', icon: CircleAlert },
  unverified: { label: 'Not verified', tone: 'neutral', icon: CircleHelp },
};

// The owner's photo gallery. Adding or removing a photo saves at once; the
// first photo is the cover on lists and the shop page.
const ShopPhotos = ({ shop }) => {
  const { run, pending } = useAction();
  // What the owner just picked, shown while it uploads.
  const [draft, setDraft] = useState(null);
  const photos = draft || shopsRepository.photos(shop);

  const save = (next) => {
    const added = next.length > photos.length;
    setDraft(next);
    run(() => shopsRepository.setPhotos(shop.id, next), {
      success: added ? 'Photos added' : 'Photo removed',
    }).then(() => setDraft(null));
  };

  return (
    <>
      <SectionHeading title={`Photos (${photos.length})`} icon={Images} />
      <View style={layout.px}>
        <ImagePickerField
          label={null}
          images={photos}
          onChange={save}
          max={MAX_SHOP_PHOTOS}
          helper={
            pending
              ? 'Saving photos…'
              : `Add up to ${MAX_SHOP_PHOTOS} photos of the shop front, inside and products. The first one is the cover.`
          }
        />
      </View>
    </>
  );
};

// What the Nukkd team decided about the shop, and what the owner can do next.
const VerificationNotice = ({ shop }) => {
  if (shop.verification === 'rejected') {
    return (
      <DemoNotice
        style={styles.notice}
        tone="danger"
        title="Verification was not approved"
        text={`${shop.verificationNote || 'Our team could not verify this shop.'}

Fix this with Edit details and save. Your shop then goes back for review.`}
      />
    );
  }
  if (shop.verification === 'pending') {
    return (
      <DemoNotice
        style={styles.notice}
        text={
          shop.verificationNote
            ? 'Thanks for the changes. Our team will check your shop again and notify you.'
            : 'Our team is checking your shop. You will get a notification when it is verified.'
        }
      />
    );
  }
  return null;
};

export const ManageShopScreen = () => {
  const nav = useNav();
  const { state, shop, remote } = useMyShop();
  const { run, pending } = useAction();
  const stock = useAction();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [product, setProduct] = useState(EMPTY_PRODUCT);
  const [errors, setErrors] = useState({});
  const [removeFor, setRemoveFor] = useState(null);
  const productsRemote = useRemote(() => shopsRepository.loadProducts(shop.id), [shop?.id], {
    cached: true,
    enabled: !!shop,
  });
  useRemote(() => shopsRepository.loadReviews(shop.id), [shop?.id], { cached: true, enabled: !!shop });

  if (!shop && remote.status !== 'ready') {
    return (
      <Screen header={<AppHeader title="My shop" />}>
        <NotFoundGate remote={remote} />
      </Screen>
    );
  }

  if (!shop) {
    return (
      <Screen header={<AppHeader title="My shop" />}>
        <EmptyState
          icon={Store}
          title="You have not registered a shop"
          message="Own a local business? Add it so neighbours can find you and browse your catalogue."
          actionLabel="Register your shop"
          onAction={() => nav.navigate('ShopForm')}
        />
      </Screen>
    );
  }

  const products = shopsRepository.products(state, shop.id);
  const rating = shopsRepository.rating(state, shop.id);
  const reviews = shopsRepository.reviews(state, shop.id);
  const pill = VERIFICATION_PILLS[shop.verification] || VERIFICATION_PILLS.unverified;

  const addProduct = () => {
    const result = validate(PRODUCT_RULES, product);
    setErrors(result.errors);
    if (!result.isValid) {
      return;
    }
    run(() => shopsRepository.addProduct(shop.id, product), {
      success: 'Item added to your catalogue',
      onFieldErrors: (fieldErrors) => setErrors((e) => ({ ...e, ...fieldErrors })),
      onSuccess: () => {
        setSheetOpen(false);
        setProduct(EMPTY_PRODUCT);
      },
    });
  };

  return (
    <Screen header={<AppHeader title="My shop" />}>
      <Card style={styles.card}>
        <View style={layout.rowBetween}>
          <Text style={[type.h2, layout.flex]}>{shop.name}</Text>
          <StatusPill label={pill.label} icon={pill.icon} tone={pill.tone} />
        </View>
        <Text style={type.caption}>
          {labelFor('shopCategory', shop.category)} · {profileRepository.localityName(state, shop.localityId)}
        </Text>
        <View style={[layout.row, styles.stats]}>
          <RatingStars rating={rating.average} count={rating.count} />
          <Text style={type.caption}>· {pluralize(products.length, 'catalogue item')}</Text>
        </View>
        <ButtonRow style={styles.actions}>
          <SecondaryButton label="View page" icon={Eye} onPress={() => nav.navigate('ShopDetails', { shopId: shop.id })} style={layout.flex} />
          <SecondaryButton label="Edit details" icon={Pencil} onPress={() => nav.navigate('ShopForm')} style={layout.flex} />
        </ButtonRow>
      </Card>
      <VerificationNotice shop={shop} />

      <ShopPhotos shop={shop} />

      <SectionHeading title="Catalogue" icon={ShoppingBasket} actionLabel="Add item" onAction={() => setSheetOpen(true)} />
      {products.length === 0 && productsRemote.refreshing ? (
        <LoadingState rows={2} />
      ) : products.length === 0 ? (
        <EmptyState
          compact
          icon={Plus}
          title="Your catalogue is empty"
          message="Add the items customers ask for most."
          actionLabel="Add item"
          onAction={() => setSheetOpen(true)}
        />
      ) : (
        <Card style={styles.listCard}>
          {products.map((item, index) => (
            <View key={item.id}>
              {index > 0 ? <Divider /> : null}
              <View style={styles.productRow}>
                <View style={layout.flex}>
                  <Text style={type.bodyStrong}>{item.name}</Text>
                  <Text style={type.caption}>
                    {formatPrice(item.price)} {item.unit}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() =>
                    stock.run(() => shopsRepository.toggleStock(item.id), {
                      success: (saved) => `${item.name} marked ${saved?.inStock ? 'in stock' : 'out of stock'}`,
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`${item.name} is ${item.inStock ? 'in stock' : 'out of stock'}. Tap to change.`}
                >
                  <StatusPill label={item.inStock ? 'In stock' : 'Out of stock'} icon={item.inStock ? PackageCheck : PackageX} tone={item.inStock ? 'success' : 'neutral'} />
                </TouchableOpacity>
                <IconButton icon={Trash2} label={`Remove ${item.name}`} color={colors.danger} size={18} onPress={() => setRemoveFor(item)} />
              </View>
            </View>
          ))}
        </Card>
      )}

      <SectionHeading
        title={`Reviews (${rating.count})`}
        icon={Star}
        actionLabel={reviews.length > 0 ? 'See all' : undefined}
        onAction={() => nav.navigate('ShopReviews', { shopId: shop.id })}
      />
      <Card style={styles.listCard}>
        {reviews.length === 0 ? (
          <Text style={[type.body, styles.reviewEmpty]}>No reviews yet. Customers can rate your shop and add photos from your shop page.</Text>
        ) : (
          reviews.slice(0, 3).map((review, index) => (
            <View key={review.id}>
              {index > 0 ? <Divider /> : null}
              <ReviewItem review={review} />
            </View>
          ))
        )}
      </Card>

      <BottomSheet
        visible={sheetOpen}
        title="Add catalogue item"
        onClose={() => setSheetOpen(false)}
        footer={<PrimaryButton label="Add item" icon={Plus} onPress={addProduct} loading={pending} />}
      >
        <FormField label="Item name" required value={product.name} onChangeText={(name) => setProduct((p) => ({ ...p, name }))} error={errors.name} />
        <FormField
          label="Price"
          required
          prefix="₹"
          keyboardType="number-pad"
          value={product.price}
          onChangeText={(price) => setProduct((p) => ({ ...p, price }))}
          error={errors.price}
        />
        <FormField label="Unit" value={product.unit} onChangeText={(unit) => setProduct((p) => ({ ...p, unit }))} placeholder="each, per kg, 250 g" />
        <FormField label="Description" multiline value={product.description} onChangeText={(description) => setProduct((p) => ({ ...p, description }))} />
      </BottomSheet>

      <ConfirmDialog
        visible={!!removeFor}
        title="Remove this item?"
        message={removeFor ? `“${removeFor.name}” will be removed from your catalogue.` : ''}
        confirmLabel="Remove"
        destructive
        busy={pending}
        onCancel={() => setRemoveFor(null)}
        onConfirm={() =>
          run(() => shopsRepository.removeProduct(removeFor.id), {
            success: 'Item removed',
            onSuccess: () => setRemoveFor(null),
          })
        }
      />
    </Screen>
  );
};

// ---- Reviews and ratings ---------------------------------------------------

export const ShopReviewsScreen = ({ route }) => {
  const state = useAppState();
  const { run, pending } = useAction();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [images, setImages] = useState([]);
  const [errors, setErrors] = useState({});

  const shop = shopsRepository.getById(state, route.shopId);
  const remote = useRemote(() => shopsRepository.loadOne(route.shopId), [route.shopId], {
    cached: !!shop,
    enabled: !!route.shopId,
  });
  const reviewsRemote = useRemote(() => shopsRepository.loadReviews(route.shopId), [route.shopId], {
    cached: state.reviews.some((r) => r.targetType === 'shop' && r.targetId === route.shopId),
    enabled: !!shop,
  });
  if (!shop) {
    return (
      <Screen header={<AppHeader title="Reviews" />}>
        <NotFoundGate remote={remote}>
          <EmptyState icon={Store} title="This shop is not available" />
        </NotFoundGate>
      </Screen>
    );
  }

  const mine = profileRepository.isMe(state, shop.ownerId);
  const reviews = shopsRepository.reviews(state, shop.id);
  const rating = shopsRepository.rating(state, shop.id);
  const myReview = reviews.find((r) => profileRepository.isMe(state, r.authorId));
  const alreadyReviewed = !!myReview;

  const openSheet = () => {
    // Reviewing again replaces your review, so start from it.
    setStars(myReview?.rating || 0);
    setText(myReview?.text || '');
    setImages(myReview?.images || []);
    setErrors({});
    setSheetOpen(true);
  };

  const submit = () => {
    const next = {};
    if (stars === 0) {
      next.stars = 'Tap a star to rate the shop.';
    }
    if (text.trim().length < 10) {
      next.text = 'Write at least 10 characters about your experience.';
    }
    setErrors(next);
    if (Object.keys(next).length > 0) {
      return;
    }
    run(() => shopsRepository.addReview(shop.id, { rating: stars, text, images }), {
      success: alreadyReviewed ? 'Your review was updated' : 'Thanks! Your review is posted.',
      onFieldErrors: ({ rating: ratingError, ...fieldErrors }) =>
        setErrors((e) => ({ ...e, ...fieldErrors, ...(ratingError ? { stars: ratingError } : {}) })),
      onSuccess: () => {
        setSheetOpen(false);
        setStars(0);
        setText('');
        setImages([]);
      },
    });
  };

  const footer = mine ? null : (
    <PrimaryButton label={alreadyReviewed ? 'Update your review' : 'Write a review'} icon={Star} onPress={openSheet} />
  );

  return (
    <Screen header={<AppHeader title="Ratings and reviews" subtitle={shop.name} />} footer={footer}>
      <Card style={styles.card}>
        <View style={layout.row}>
          <Text style={styles.bigRating}>{rating.count ? rating.average.toFixed(1) : '–'}</Text>
          <View style={layout.flex}>
            <RatingStars rating={rating.average} count={rating.count} showValue={false} size={18} />
            <Text style={type.caption}>{rating.count ? `Based on ${pluralize(rating.count, 'review')}` : 'No reviews yet'}</Text>
          </View>
        </View>
        {[5, 4, 3, 2, 1].map((star) => {
          const count = reviews.filter((r) => r.rating === star).length;
          const share = rating.count ? count / rating.count : 0;
          return (
            <View key={star} style={styles.barRow} accessible accessibilityLabel={`${star} stars: ${pluralize(count, 'review')}`}>
              <Text style={[type.caption, styles.barLabel]}>{star}</Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${share * 100}%` }]} />
              </View>
              <Text style={[type.caption, styles.barCount]}>{count}</Text>
            </View>
          );
        })}
      </Card>

      {reviews.length === 0 && reviewsRemote.status === 'loading' ? (
        <LoadingState rows={2} />
      ) : reviews.length === 0 ? (
        <EmptyState compact icon={Star} title="No reviews yet" message={mine ? 'Reviews from customers will appear here.' : 'Share your experience to help neighbours.'} />
      ) : (
        <Card style={styles.card}>
          {reviews.map((review, index) => (
            <View key={review.id}>
              {index > 0 ? <Divider /> : null}
              <ReviewItem review={review} />
            </View>
          ))}
        </Card>
      )}

      <BottomSheet
        visible={sheetOpen}
        title={`Review ${shop.name}`}
        onClose={() => setSheetOpen(false)}
        footer={<PrimaryButton label={alreadyReviewed ? 'Update review' : 'Submit review'} icon={Send} onPress={submit} loading={pending} />}
      >
        <Text style={[type.label, styles.ratingLabel]}>Your rating</Text>
        <RatingInput
          value={stars}
          onChange={(value) => {
            setStars(value);
            setErrors((e) => ({ ...e, stars: undefined }));
          }}
        />
        {errors.stars ? <Text style={styles.error}>{errors.stars}</Text> : null}
        <FormField
          label="Your review"
          required
          multiline
          value={text}
          onChangeText={(value) => {
            setText(value);
            setErrors((e) => ({ ...e, text: undefined }));
          }}
          error={errors.text}
          placeholder="What did you buy, and how was it?"
          maxLength={400}
        />
        <ImagePickerField
          label="Photos (optional)"
          images={images}
          onChange={(next) => {
            setImages(next);
            setErrors((e) => ({ ...e, images: undefined }));
          }}
          max={MAX_REVIEW_PHOTOS}
          error={errors.images}
          helper={`Up to ${MAX_REVIEW_PHOTOS} photos of what you bought or the shop.`}
        />
      </BottomSheet>
    </Screen>
  );
};

const styles = createStyles(() => ({
  notice: { marginHorizontal: spacing.lg, marginTop: spacing.lg },
  card: { marginHorizontal: spacing.lg, marginTop: spacing.lg },
  listCard: { marginHorizontal: spacing.lg, paddingVertical: spacing.xs },
  stats: { marginTop: spacing.sm },
  reviewEmpty: { paddingVertical: spacing.md },
  actions: { marginTop: spacing.lg },
  productRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  bigRating: { fontSize: 40, lineHeight: 46, fontWeight: '800', color: colors.primaryText, marginRight: spacing.md },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  barLabel: { width: 12, textAlign: 'center' },
  barTrack: { flex: 1, height: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceAlt, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: radius.pill, backgroundColor: colors.star },
  barCount: { width: 20, textAlign: 'right' },
  ratingLabel: { marginTop: spacing.md },
  error: { ...type.caption, color: colors.danger },
}));
