import React, { useState } from 'react';
import { View } from 'react-native';
import { Check, Eye, HandCoins, PackageX, Pencil, Send } from 'lucide-react-native';
import {
  AppHeader,
  ButtonRow,
  DemoNotice,
  EmptyState,
  FormField,
  FormSection,
  ImagePickerField,
  NotFoundGate,
  PrimaryButton,
  Screen,
  SecondaryButton,
  SelectField,
  SwitchRow,
  useAction,
  useRemote,
  useToast,
} from '../../core/components';
import { useHardwareBack, useNav } from '../../core/navigation/NavigationContext';
import { layout, spacing, createStyles } from '../../core/theme';
import { maxLength, minLength, numeric, required, validate } from '../../core/utils/validation';
import { LISTING_CATEGORIES, LISTING_CONDITIONS } from '../../data/catalog';
import { listingsRepository } from '../../data/repositories';
import { getState, useAppState } from '../../data/store';
import { ListingBody } from './ListingDetailsScreen';

export const LISTING_RULES = {
  title: [required('Give your listing a title.'), minLength(5, 'Use at least 5 characters so buyers know what it is.'), maxLength(80)],
  description: [required('Describe the item.'), minLength(20, 'Add a little more detail (at least 20 characters).')],
  price: [required('Enter a price. Use 0 to give it away.'), numeric({ min: 0, max: 10000000, message: 'Enter a valid price in rupees.' })],
  category: [required('Choose a category.')],
  condition: [required('Choose the condition.')],
  localityId: [required('Choose a locality.')],
};

const toForm = (listing, defaultLocalityId) =>
  listing
    ? {
        title: listing.title,
        description: listing.description,
        price: String(listing.price),
        category: listing.category,
        subcategory: listing.subcategory,
        condition: listing.condition,
        images: listing.images,
        localityId: listing.localityId,
        negotiable: listing.negotiable,
      }
    : {
        title: '',
        description: '',
        price: '',
        category: null,
        subcategory: '',
        condition: null,
        images: [],
        localityId: defaultLocalityId,
        negotiable: false,
      };

export const ListingFormScreen = ({ route }) => {
  const state = useAppState();
  const editing = route.listingId ? listingsRepository.getById(state, route.listingId) : null;
  const remote = useRemote(() => listingsRepository.loadOne(route.listingId), [route.listingId], {
    cached: !!editing,
    enabled: !!route.listingId,
  });
  if (route.listingId && !editing) {
    return (
      <Screen header={<AppHeader title="Edit listing" />}>
        <NotFoundGate remote={remote}>
          <EmptyState icon={PackageX} title="This listing is no longer available" message="It may have been removed." />
        </NotFoundGate>
      </Screen>
    );
  }
  return <ListingForm editing={editing} />;
};

const ListingForm = ({ editing }) => {
  const nav = useNav();
  const state = useAppState();
  const toast = useToast();
  const { run, pending } = useAction();

  const [form, setForm] = useState(() => toForm(editing, getState().selectedLocalityId));
  const [errors, setErrors] = useState({});
  const [step, setStep] = useState('edit');

  useHardwareBack(step === 'preview', () => setStep('edit'));

  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const category = LISTING_CATEGORIES.find((c) => c.id === form.category);
  const subcategories = (category?.subcategories || []).map((label) => ({ id: label, label }));
  const localities = state.localities.map((l) => ({ id: l.id, label: l.name }));

  const goToPreview = () => {
    const result = validate(LISTING_RULES, form);
    setErrors(result.errors);
    if (!result.isValid) {
      toast.show('Fix the highlighted fields to continue.', 'error');
      return;
    }
    setStep('preview');
  };

  // Problems the server finds are shown on the form itself.
  const onFieldErrors = (fieldErrors) => {
    setErrors((e) => ({ ...e, ...fieldErrors }));
    setStep('edit');
  };

  const submit = () => {
    if (editing) {
      run(() => listingsRepository.update(editing.id, form), {
        success: 'Listing updated',
        onFieldErrors,
        onSuccess: () => nav.goBack(),
      });
      return;
    }
    run(() => listingsRepository.create(form), {
      success: 'Listing posted. Neighbours can see it now.',
      onFieldErrors,
      onSuccess: (listing) => nav.replace('ListingDetails', { listingId: listing.id }),
    });
  };

  if (step === 'preview') {
    return (
      <Screen
        header={<AppHeader title="Preview listing" onBack={() => setStep('edit')} showBack />}
        footer={
          <ButtonRow>
            <SecondaryButton label="Keep editing" icon={Pencil} onPress={() => setStep('edit')} style={layout.flex} />
            <PrimaryButton
              label={editing ? 'Save changes' : 'Post listing'}
              icon={editing ? Check : Send}
              onPress={submit}
              loading={pending}
              style={layout.flex}
            />
          </ButtonRow>
        }
      >
        <DemoNotice
          tone="info"
          style={styles.notice}
          text="This is how buyers will see it."
        />
        <ListingBody listing={{ ...form, status: 'active' }} sellerId={state.currentUserId} />
      </Screen>
    );
  }

  return (
    <Screen
      keyboard
      header={<AppHeader title={editing ? 'Edit listing' : 'Sell an item'} subtitle={editing ? undefined : 'Takes about a minute'} />}
      footer={<PrimaryButton label="Preview" icon={Eye} onPress={goToPreview} />}
    >
      <FormSection>
        <ImagePickerField label="Photos" images={form.images} onChange={set('images')} max={4} helper="Add up to 4 photos. The first one is the cover." />
      </FormSection>

      <FormSection title="About the item">
        <FormField
          label="Title"
          required
          value={form.title}
          onChangeText={set('title')}
          error={errors.title}
          placeholder="e.g. Study table, solid wood"
          maxLength={80}
        />
        <FormField
          label="Description"
          required
          multiline
          value={form.description}
          onChangeText={set('description')}
          error={errors.description}
          placeholder="Age, condition, what is included, and why you are selling"
          maxLength={600}
        />
        <SelectField
          label="Category"
          required
          options={LISTING_CATEGORIES}
          iconKind="listing"
          value={form.category}
          onChange={(id) => {
            set('category')(id);
            setForm((f) => ({ ...f, subcategory: '' }));
          }}
          error={errors.category}
        />
        {subcategories.length > 0 ? (
          <SelectField label="Subcategory" options={subcategories} value={form.subcategory} onChange={set('subcategory')} />
        ) : null}
        <SelectField
          label="Condition"
          required
          options={LISTING_CONDITIONS}
          value={form.condition}
          onChange={set('condition')}
          error={errors.condition}
        />
      </FormSection>

      <FormSection title="Price and location">
        <FormField
          label="Price"
          required
          prefix="₹"
          keyboardType="number-pad"
          value={form.price}
          onChangeText={set('price')}
          error={errors.price}
          placeholder="0"
        />
        <SwitchRow
          icon={HandCoins}
          label="Open to offers"
          description="Shows a Negotiable badge on your listing."
          value={form.negotiable}
          onValueChange={set('negotiable')}
        />
        <SelectField
          label="Approximate location"
          required
          options={localities}
          value={form.localityId}
          onChange={set('localityId')}
          error={errors.localityId}
          helper="Only the locality name is shown. Your address is never displayed."
        />
      </FormSection>
      <DemoNotice
        tone="success"
        style={styles.privacy}
        text="Only your locality is shown to buyers. Your address and phone number stay private."
      />
      <View style={styles.bottomSpace} />
    </Screen>
  );
};

const styles = createStyles(() => ({
  notice: { margin: spacing.lg },
  privacy: { marginHorizontal: spacing.lg, marginTop: spacing.xl },
  bottomSpace: { height: spacing.lg },
}));
