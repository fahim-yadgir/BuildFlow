
export type PlanName = 'Basic' | 'Standard' | 'Premium';

export interface PlanLimits {
  shops: number;
  godowns: number;
  staff: number;
}

export interface BusinessSubscription {
  businessId: string;
  plan: PlanName;
  customLimitsEnabled: boolean;
  limits: PlanLimits;
}

export const DEFAULT_PLAN_LIMITS: Record<PlanName, PlanLimits> = {
  Basic: {
    shops: 1,
    godowns: 1,
    staff: 1,
  },

  Standard: {
    shops: 5,
    godowns: 5,
    staff: 10,
  },

  Premium: {
    shops: 0,
    godowns: 0,
    staff: 0,
  },
};

export const PLAN_DETAILS = {
  Basic: {
    name: 'Basic',
    customizable: false,
    description: 'For small businesses',
  },

  Standard: {
    name: 'Standard',
    customizable: true,
    description: 'For growing businesses',
  },

  Premium: {
    name: 'Premium',
    customizable: true,
    description: 'Flexible limits for larger businesses',
  },
} as const;

const STORAGE_KEY = 'alq_business_subscriptions';

function readSubscriptions(): BusinessSubscription[] {
  if (typeof localStorage === 'undefined') return [];

  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveSubscriptions(data: BusinessSubscription[]) {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }
}

export function getBusinessSubscription(
  businessId: string
): BusinessSubscription | undefined {
  return readSubscriptions().find(
    (item) => item.businessId === businessId
  );
}

export function assignBusinessPlan(
  businessId: string,
  plan: PlanName,
  customLimitsEnabled = false,
  customLimits?: PlanLimits
): BusinessSubscription {
  if (!businessId) {
    throw new Error('Business ID is required.');
  }

  if (plan === 'Basic' && customLimitsEnabled) {
    throw new Error('Basic plan does not support customized limits.');
  }

  if (plan === 'Premium' && !customLimitsEnabled) {
    customLimitsEnabled = true;
  }

  const limits = customLimitsEnabled
    ? customLimits
    : DEFAULT_PLAN_LIMITS[plan];

  if (!limits) {
    throw new Error('Please configure all customized limits.');
  }

  for (const key of ['shops', 'godowns', 'staff'] as const) {
    if (
      !Number.isInteger(limits[key]) ||
      limits[key] < 1
    ) {
      throw new Error(`Enter a valid ${key} limit.`);
    }
  }

  const subscription: BusinessSubscription = {
    businessId,
    plan,
    customLimitsEnabled,
    limits: { ...limits },
  };

  const subscriptions = readSubscriptions();

  const existingIndex = subscriptions.findIndex(
    (item) => item.businessId === businessId
  );

  if (existingIndex >= 0) {
    subscriptions[existingIndex] = subscription;
  } else {
    subscriptions.push(subscription);
  }

  saveSubscriptions(subscriptions);

  return subscription;
}

export function getEffectivePlanLimits(
  businessId: string
): PlanLimits {
  const subscription = getBusinessSubscription(businessId);

  if (!subscription) {
    return DEFAULT_PLAN_LIMITS.Basic;
  }

  return subscription.limits;
}

export function canCreateResource(
  businessId: string,
  resource: keyof PlanLimits,
  currentCount: number
): boolean {
  const limits = getEffectivePlanLimits(businessId);

  return currentCount < limits[resource];
}

export function getResourceLimitMessage(
  businessId: string,
  resource: keyof PlanLimits,
  currentCount: number
): string | null {
  const limits = getEffectivePlanLimits(businessId);

  if (currentCount < limits[resource]) {
    return null;
  }

  return `Your plan allows only ${limits[resource]} ${resource}. Upgrade or customize your plan to add more.`;
}

export function getAllBusinessSubscriptions(): BusinessSubscription[] {
  return readSubscriptions();
}
