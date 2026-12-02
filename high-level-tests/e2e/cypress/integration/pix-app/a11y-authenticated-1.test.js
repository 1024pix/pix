describe("a11y", () => {
  const viewports = [
    { width: 350, height: 667 },
    { width: 1280, height: 800 },
  ];

  beforeEach(() => {
    cy.task("db:fixture", "users");
    cy.task("db:fixture", "authentication-methods");
    cy.task("db:fixture", "administration_teams");
    cy.task('db:fixture', "organization_learner_types");
    cy.task("db:fixture", "organizations");
    cy.task("db:fixture", "memberships");
    cy.task("db:fixture", "organization-invitations");
    cy.task("db:fixture", "user-orga-settings");
    cy.task("db:fixture", "target-profiles");
    cy.task("db:fixture", "target-profile-shares");
    cy.task("db:fixture", "target-profile_tubes");
    cy.task("db:fixture", "campaigns");
    cy.task("db:fixture", "campaign_skills");
    cy.task("db:fixture", "organization-learners");
    cy.task("db:fixture", "campaign-participations");
    cy.task("db:fixture", "assessments");
    cy.task("db:fixture", "answers");
    cy.task("db:fixture", "knowledge-elements");
    cy.task("db:fixture", "legal-document-versions");
    cy.task("db:fixture", "legal-document-version-user-acceptances");
  });

  describe("Authenticated pages", () => {
    const authenticatedPages = [
      { url: "/accueil" },
      { url: "/campagnes/NERA/evaluation/resultats" },
    ];

    authenticatedPages.forEach(({ url, skipFailures = false }) => {
      it(`${url} should be accessible`, () => {
        // when
        cy.login("john.snow@pix.fr", "pix123", url);

        cy.get(".app-loader").should("not.exist");

        cy.injectAxe();

        // then
        viewports.forEach(({ width, height }) => {
          cy.viewport(width, height);
          cy.checkA11yAndShowViolations({ skipFailures, url });
        });
      });
    });
  });
});
