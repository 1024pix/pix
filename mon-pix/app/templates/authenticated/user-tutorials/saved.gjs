import Cards from 'mon-pix/components/tutorials/cards';
import Header from 'mon-pix/components/tutorials/header';
import SavedEmpty from 'mon-pix/components/tutorials/saved-empty';
import PaginationWrapper from 'mon-pix/components/ui/pagination-wrapper';
<template>
  <div class="user-tutorials global-page-container">
    <Header @onTriggerFilterButton={{@controller.showSidebar}} @shouldShowFilterButton={{false}} />
    <div class="user-tutorials-content global-page-container__streched-content">
      {{#if @model.savedTutorials.meta.pagination.rowCount}}
        <Cards @tutorials={{@model.savedTutorials}} @afterRemove={{@controller.refresh}} />
        <PaginationWrapper
          @pagination={{@model.savedTutorials.meta.pagination}}
          @pageOptions={{@controller.pageOptions}}
          @isCondensed={{true}}
        />
      {{else}}
        <SavedEmpty />
      {{/if}}
    </div>
  </div>
</template>
