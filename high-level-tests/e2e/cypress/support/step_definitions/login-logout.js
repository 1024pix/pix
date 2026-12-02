const {
  Given,
  When,
} = require("@badeball/cypress-cucumber-preprocessor");

// Given
Given(`je me connecte avec le compte {string}`, (email) => {
  cy.get('input[name="login"]').type(email);
  cy.get('input[name="password"]').type("pix123");
  cy.get("button[type=submit]").click();
});

// When
When("je me connecte à Pix via le GAR", () => {
  cy.loginExternalPlatformForTheFirstTime();
});
