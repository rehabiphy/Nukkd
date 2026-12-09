import React, { useEffect, useRef, useState } from 'react';
import { Image, Modal, ScrollView, StatusBar, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Image as ImageIcon, MapPin, X } from 'lucide-react-native';
import { colorForKey, colors, radius, spacing, type, createStyles } from '../theme';
import { initials } from '../utils/format';

// `uri` is either a remote URL or a bundled photo (a require() number).
const toSource = (uri) => (typeof uri === 'string' ? { uri } : uri);

// Image over a tinted placeholder. If there is no uri, or it fails to load
// (offline), the placeholder with its icon stays visible.
export const AppImage = ({ uri, icon: Icon = ImageIcon, tint = colors.primaryTint, iconColor = colors.primaryText, style, label }) => {
  const [failed, setFailed] = useState(false);
  const showImage = !!uri && !failed;
  return (
    <View
      style={[styles.placeholder, { backgroundColor: tint }, style]}
      accessible={!!label}
      accessibilityRole={label ? 'image' : undefined}
      accessibilityLabel={label}
    >
      <Icon size={28} color={iconColor} />
      {showImage ? (
        <Image source={toSource(uri)} style={StyleSheet.absoluteFill} resizeMode="cover" onError={() => setFailed(true)} />
      ) : null}
    </View>
  );
};

export const Avatar = ({ name, uri, size = 40, onPress, style, accessibilityLabel }) => {
  const [failed, setFailed] = useState(false);
  const dimension = { width: size, height: size, borderRadius: size / 2 };
  const content = (
    <View style={[styles.avatar, dimension, { backgroundColor: colorForKey(name) }, style]}>
      <Text style={[styles.avatarText, { fontSize: Math.max(11, size * 0.38) }]}>{initials(name)}</Text>
      {uri && !failed ? (
        <Image source={toSource(uri)} style={[StyleSheet.absoluteFill, dimension]} onError={() => setFailed(true)} />
      ) : null}
    </View>
  );
  if (!onPress) {
    return content;
  }
  return (
    <TouchableOpacity onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel || `Open profile of ${name}`}>
      {content}
    </TouchableOpacity>
  );
};

// Overlapping avatars with a "+N" tail, used for participants and members.
export const AvatarStack = ({ users, max = 4, size = 26 }) => {
  const shown = users.slice(0, max);
  const extra = users.length - shown.length;
  return (
    <View style={styles.stack}>
      {shown.map((user, index) => (
        <Avatar
          key={user.id}
          name={user.displayName}
          uri={user.avatarUri}
          size={size}
          style={[styles.stackItem, index > 0 && { marginLeft: -size * 0.3 }]}
        />
      ))}
      {extra > 0 ? <Text style={[type.caption, styles.stackExtra]}>+{extra}</Text> : null}
    </View>
  );
};

// A row of photo thumbnails; tapping one opens them full screen.
// `label` names the photos for screen readers, e.g. "Shop photo".
export const PhotoGallery = ({ photos, size = 104, label = 'Photo', style }) => {
  const [openAt, setOpenAt] = useState(null);
  if (!photos?.length) {
    return null;
  }
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.galleryRow, style]}>
        {photos.map((uri, index) => (
          <TouchableOpacity
            key={`${index}-${String(uri).slice(-40)}`}
            onPress={() => setOpenAt(index)}
            accessibilityRole="imagebutton"
            accessibilityLabel={`Open ${label.toLowerCase()} ${index + 1} of ${photos.length}`}
          >
            <AppImage uri={uri} style={[styles.galleryThumb, { width: size, height: size }]} />
          </TouchableOpacity>
        ))}
      </ScrollView>
      <PhotoViewer photos={photos} index={openAt} onClose={() => setOpenAt(null)} label={label} />
    </>
  );
};

// Full-screen photos to swipe through, opened at `index` (null = closed).
export const PhotoViewer = ({ photos, index, onClose, label = 'Photo' }) => {
  const { width, height } = useWindowDimensions();
  const [page, setPage] = useState(index || 0);
  const scroller = useRef(null);
  const visible = index !== null && index !== undefined;
  useEffect(() => {
    if (visible) {
      setPage(index);
    }
  }, [visible, index]);
  // Open on the photo that was tapped (contentOffset alone is iOS-only).
  const showTapped = () => scroller.current?.scrollTo({ x: (index || 0) * width, animated: false });
  return (
    <Modal visible={visible} onRequestClose={onClose} animationType="fade" statusBarTranslucent>
      <View style={styles.viewer}>
        {visible ? (
          <ScrollView
            ref={scroller}
            horizontal
            pagingEnabled
            onContentSizeChange={showTapped}
            showsHorizontalScrollIndicator={false}
            contentOffset={{ x: (index || 0) * width, y: 0 }}
            onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          >
            {photos.map((uri, i) => (
              <Image
                key={`${i}-${String(uri).slice(-40)}`}
                source={toSource(uri)}
                style={{ width, height }}
                resizeMode="contain"
                accessibilityLabel={`${label} ${i + 1} of ${photos.length}`}
              />
            ))}
          </ScrollView>
        ) : null}
        <View style={styles.viewerBar} pointerEvents="box-none">
          <Text style={styles.viewerCount}>
            {page + 1} / {photos.length}
          </Text>
          <TouchableOpacity onPress={onClose} style={styles.viewerClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close photos">
            <X size={22} color={colors.white} />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

// Decorative street map for venue pickers and shop/event locations: green
// land, a park, white roads and a pin with the place name. It is a preview,
// not a real map; real maps need a native SDK and a key.
export const MapPreview = ({ label, height = 130, style }) => (
  <View style={[styles.map, { height }, style]} accessibilityRole="image" accessibilityLabel={label ? `Map: ${label}` : 'Map'}>
    <Svg width="100%" height="100%" viewBox="0 0 320 130" preserveAspectRatio="xMidYMid slice">
      <Rect x="0" y="0" width="320" height="130" fill={colors.mapLand} />
      <Rect x="18" y="14" width="84" height="44" rx="8" fill={colors.mapPark} />
      <Rect x="214" y="78" width="92" height="40" rx="8" fill={colors.mapPark} />
      <Circle cx="250" cy="28" r="16" fill={colors.mapPark} />
      <Path d="M0 76 L320 64" stroke={colors.mapRoad} strokeWidth="10" />
      <Path d="M150 0 L170 130" stroke={colors.mapRoad} strokeWidth="9" />
      <Path d="M0 112 L120 104 L320 118" stroke={colors.mapRoad} strokeWidth="5" />
      <Path d="M236 0 L226 130" stroke={colors.mapRoad} strokeWidth="5" />
    </Svg>
    <View style={styles.mapPinWrap} pointerEvents="none">
      <View style={styles.mapPin}>
        <MapPin size={18} color={colors.onPrimary} strokeWidth={2.4} />
      </View>
      {label ? (
        <View style={styles.mapLabel}>
          <Text style={styles.mapLabelText} numberOfLines={1}>
            {label}
          </Text>
        </View>
      ) : null}
    </View>
  </View>
);

const styles = createStyles(() => ({
  map: { borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  mapPinWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 6 },
  mapPin: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.white,
  },
  mapLabel: { maxWidth: '80%', paddingHorizontal: spacing.md, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.surface },
  mapLabelText: { ...type.label, fontSize: 12 },
  placeholder: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: radius.md },
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarText: { color: colors.onPrimary, fontWeight: '700' },
  stack: { flexDirection: 'row', alignItems: 'center' },
  galleryRow: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  galleryThumb: { borderRadius: radius.md },
  viewer: { flex: 1, backgroundColor: '#000000' },
  viewerBar: {
    position: 'absolute',
    top: (StatusBar.currentHeight || 0) + spacing.md,
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  viewerCount: { color: colors.white, fontSize: 15, fontWeight: '700' },
  viewerClose: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  stackItem: { borderWidth: 2, borderColor: colors.surface },
  stackExtra: { marginLeft: 6, fontWeight: '600' },
}));
