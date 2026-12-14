"use client"

import * as React from "react"
import { InputMask, type InputMaskProps } from "@/components/ui/input-mask"

type PhoneInputProps = Omit<InputMaskProps, "mask"> & {
  mask?: string
}

function PhoneInput({ mask = "(999) 999-9999", ...props }: PhoneInputProps) {
  return <InputMask data-slot="phone-input" mask={mask} {...props} />
}

export { PhoneInput }