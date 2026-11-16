import { createFormHook } from '@tanstack/react-form'
import { fieldContext, formContext } from './contexts'
import {
  AmountField,
  CurrencyField,
  DateField,
  SelectField,
  TextField,
} from './fields'

export const { useAppForm, withForm, withFieldGroup } = createFormHook({
  fieldContext,
  formContext,
  fieldComponents: {
    TextField,
    AmountField,
    SelectField,
    DateField,
    CurrencyField,
  },
  formComponents: {},
})

export { fieldContext, formContext, useFieldContext, useFormContext } from './contexts'
export { composerSubmitState } from './composer-submit-state'
export { fieldErrorText } from './field-error-text'
export type { SelectOption } from './fields'
