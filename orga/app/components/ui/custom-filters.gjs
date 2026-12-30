import { PixSearchInput } from '@1024pix/nebulix-ember';
import { get } from '@ember/helper';
import { action } from '@ember/object';
import Component from '@glimmer/component';
import ENV from 'pix-orga/config/environment';

import getExtraColumnLabel from '../../helpers/get-extra-column-label';
import UiMultiSelectFilter from './multi-select-filter';

const debounceTime = ENV.pagination.debounce;

export default class CustomFilters extends Component {
  @action
  hasFilterOptions(columnName) {
    return this.args.options?.find(({ attributeName }) => attributeName === columnName) ?? false;
  }

  @action
  filterOptions(columnName) {
    return this.args.options
      .find(({ attributeName }) => attributeName === columnName)
      .values.map((option) => ({ label: option, value: option }));
  }

  <template>
    {{#each @filters as |customFilter|}}
      {{#let (getExtraColumnLabel customFilter) as |columnName|}}
        {{#if (this.hasFilterOptions customFilter)}}
          <UiMultiSelectFilter
            @field="extraFilters.{{customFilter}}"
            @label={{columnName}}
            @placeholder={{columnName}}
            @onSelect={{@onFilter}}
            @selectedOption={{get @values customFilter}}
            @options={{this.filterOptions customFilter}}
            @emptyMessage=""
          />
        {{else}}
          <PixSearchInput
            @id="extraFilters.{{customFilter}}"
            value={{get @values customFilter}}
            @screenReaderOnly={{true}}
            @placeholder={{columnName}}
            @debounceTimeInMs={{debounceTime}}
            @triggerFiltering={{@onFilter}}
          >
            <:label>{{columnName}}</:label>
          </PixSearchInput>
        {{/if}}
      {{/let}}
    {{/each}}
  </template>
}
