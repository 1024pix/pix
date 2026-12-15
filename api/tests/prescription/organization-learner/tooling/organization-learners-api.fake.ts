import { OrganizationLearner } from '../../../../src/prescription/organization-learner/application/api/models/OrganizationLearner.js';

type GivenOrganizationLearner = {
  firstName: string;
  lastName: string;
  division: string;
};
type GivenOrganizationLearnerResult = {
  organizationLearnerId: number;
  organizationId: number;
  userId: number;
};

export function getFake() {
  const organizationLearners: Map<number, ReturnType<typeof OrganizationLearner>> = new Map();
  let lastId = 1000;
  function nextId() {
    return ++lastId;
  }
  return {
    given: {
      organizationLearnersForOrganization: (args: GivenOrganizationLearner[]) =>
        given(nextId, organizationLearners, args),
    },
    find: ({ organizationId }: { organizationId: number }) => find({ organizationLearners, organizationId }),
  };
}

function find({
  organizationLearners,
  organizationId,
}: {
  organizationLearners: Map<number, ReturnType<typeof OrganizationLearner>>;
  organizationId: number;
}): Promise<ReturnType<typeof OrganizationLearner>[]> {
  const res = [];
  organizationLearners.forEach((organizationLearner) => {
    if (organizationLearner.organizationId === organizationId) res.push({ ...organizationLearner });
  });
  return Promise.resolve({
    organizationLearners: res.toSorted(
      (a, b) =>
        a.firstName.localeCompare(b.firstName, { sensitivity: 'base' }) ||
        a.lastName.localeCompare(b.lastName, { sensitivity: 'base' }) ||
        a.id - b.id,
    ),
  });
}

function given(
  nextId: () => number,
  organizationLearners: Map<number, ReturnType<typeof OrganizationLearner>>,
  args: GivenOrganizationLearner[],
): GivenOrganizationLearnerResult[] {
  const organizationId = nextId();
  const res = [];
  for (const learnerArg of args) {
    const organizationLearnerId = nextId();
    const userId = nextId();
    organizationLearners.set(
      organizationLearnerId,
      new OrganizationLearner({
        id: organizationLearnerId,
        firstName: learnerArg.firstName,
        lastName: learnerArg.lastName,
        userId,
        organizationId,
        features: undefined,
        ['Libellé classe']: learnerArg.division,
      }),
    );
    res.push({
      organizationLearnerId,
      organizationId,
      userId,
    });
  }
  return res;
}
