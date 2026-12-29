// Organization subscriptions, ported from live-repo
// organizations/profile/subscriptions/subscriptionServices.js and SubscriptionTypes.tsx.
// Used by the organization profile's Subscriptions tab (owner: slice C3).
// Query key: orgProfileKeys.subscriptions.moduleOptions. The list itself is not fetched: the
// tab reads authOrganization.organization.active_subscriptions, like web.
import { api } from '../../../client';

// ---------- types (web SubscriptionTypes.tsx) ----------

export type SubscriptionCurrency = {
  id: number;
  name: string;
  symbol: string;
  code: string;
  exchangeRate: number;
};

/** A module saved on a subscription (`rate` is its monthly rate). */
export type SubscriptionModuleLine = {
  id: number;
  name: string;
  rate: number;
  description?: string;
};

/** An additional feature saved on a subscription. */
export type SubscriptionAdditionalFeature = {
  id: number;
  subscription_id?: number;
  additional_feature_id?: number;
  quantity: number;
  rate: number;
  description: string | null;
  feature: {
    id: number;
    name: string;
    description?: string | null;
    measurement_unit_id?: number;
    unit: { id: number; name: string; symbol: string };
  };
};

export type SubscriptionSuccessor = {
  id: number;
  subscriptionNo: string;
  start_date: string;
  end_date: string;
  months: number;
  status: string;
  days_remaining: number;
};

/** One of authOrganization.organization.active_subscriptions. */
export type Subscription = {
  id: number;
  organization_id: number;
  start_date: string;
  end_date: string;
  months: number;
  remarks?: string;
  grace_period: number;
  subscriptionNo?: string;
  created_at: string;
  currency_id: number;
  currency: SubscriptionCurrency;
  exchange_rate: number;
  days_remaining: number;
  renewal_window: number;
  status: string;
  modules: SubscriptionModuleLine[];
  additional_features: SubscriptionAdditionalFeature[];
  successor?: SubscriptionSuccessor | null;
};

/** An additional feature a module offers (GET /modules_options). */
export type ModuleAdditionalFeatureOption = {
  id: number;
  name?: string;
  rate: number;
  quantity: number;
  unit?: { symbol?: string } | null;
};

/** A module the form can subscribe to, with its default monthly rate. */
export type SubscriptionModuleOption = {
  id: number;
  name: string;
  monthly_rate?: number | null;
  description?: string;
  additional_features?: ModuleAdditionalFeatureOption[];
};

/** Web SubscriptionsForm's request body. */
export type SubscriptionPayload = {
  id?: number;
  organization_id: number | null;
  start_date: string;
  months: number;
  remarks?: string;
  grace_period: number;
  modules: { id: number; rate: number }[];
  additional_features: { additional_feature_id: number; rate: number; quantity: number }[];
};

export type SubscriptionResponse = { message?: string };

export const organizationSubscriptionsApi = {
  // Web: subscriptionServices.getSubscriptionModules → /api/organizations/subscriptions/modulesOptions
  // → GET /modules_options.
  async moduleOptions() {
    const { data } = await api.get<SubscriptionModuleOption[]>('/modules_options');
    return data;
  },

  // Web: subscriptionServices.addSubscription → /api/organizations/subscriptions/add
  // → POST /subscriptions.
  async create(payload: SubscriptionPayload) {
    const { data } = await api.post<SubscriptionResponse>('/subscriptions', payload);
    return data;
  },
};
